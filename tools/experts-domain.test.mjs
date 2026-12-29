import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeFile,ExpertInputError,expertsMode,LANGUAGES,missingForReview,OFFER_KINDS,parseDiploma,parseProfile,slugify,SPECIALTIES} from '../apps/api/src/experts-domain.ts';
import * as web from '../apps/web/lib/experts.ts';
const base={nameUk:'Олена Зоря',nameEn:'Olena Zoria',bioUk:'Читаю карти з 2015 року.',bioEn:'',practiceSince:2015,specialties:['jyotish'],languages:['uk'],offers:[{kind:'natal',priceUah:1900,priceUsd:89,days:5}]};
const code=(change,want)=>assert.throws(()=>parseProfile({...base,...change},new Date('2026-12-28')),e=>e instanceof ExpertInputError&&e.code===want,JSON.stringify(change));
test('the list is hidden unless the mode is exact',()=>{for(const [v,want] of [[undefined,'off'],['LIVE','off'],['1','off'],['preview','preview'],['live','live']])assert.equal(expertsMode({EXPERTS_MODE:v}),want);});
test('a normal profile passes; years and prices are not mistaken for phone numbers',()=>{
 assert.deepEqual(parseProfile(base).offers,base.offers);
 assert.ok(parseProfile({...base,bioUk:'Навчалася у 2015–2018, 2020 та 2021 роках. Понад 1 200 консультацій.\n\nПрацюю з D1 і D9.'}).bioUk.includes('\n\n'));
});
test('contacts, markup, unknown options and wild prices are refused',()=>{
 for(const bioUk of ['Пишіть +38 (067) 123-45-67','мій телефон 0671234567','olena@example.com','https://site.example','t.me/olena','інста @olena_zoria'])code({bioUk},'contacts');
 code({bioUk:'<b>x</b>'},'bio');code({nameUk:'О'},'name');code({specialties:['tarot']},'specialties');code({languages:['ru']},'languages');code({practiceSince:2090},'practiceSince');
 for(const o of [{priceUah:1},{priceUsd:9999},{days:0},{kind:'tarot'},{priceUah:'900'}])code({offers:[{...base.offers[0],...o}]},'offers');
 code({offers:[base.offers[0],base.offers[0]]},'offers');
});
test('review needs a photo, a price, a bio and a diploma of any school',()=>{
 const full={bioUk:'я'.repeat(80),bioEn:'',specialties:['jyotish'],languages:['uk'],offers:base.offers,hasPhoto:true,diplomas:1,academy:0};
 assert.deepEqual(missingForReview(full),[]);assert.deepEqual(missingForReview({...full,diplomas:0,academy:1}),[]);
 assert.deepEqual(missingForReview({...full,bioUk:'',specialties:[],languages:[],offers:[],hasPhoto:false,diplomas:0}),['bio','specialties','languages','offers','photo','diploma']);
});
test('page addresses never collide with service routes',()=>{assert.equal(slugify('Олена Зоря'),'olena-zoria');assert.equal(slugify('Щасна Юлія'),'shchasna-iuliia');for(const x of ['Me','admin','Menu','星'])assert.match(slugify(x),/^expert/);});
test('files are recognised by content',()=>{
 const pdf=Buffer.from('%PDF-1.7 fixture file').toString('base64');assert.equal(decodeFile(pdf).kind,'pdf');assert.equal(decodeFile(Buffer.from('<svg onload=x></svg>!').toString('base64')).kind,'image');
 for(const bad of [null,'','%%%%','a'.repeat(1_500_000)])assert.throws(()=>decodeFile(bad),ExpertInputError);
 assert.throws(()=>parseDiploma({title:'x',school:'y',year:2020,data:pdf}),ExpertInputError);assert.equal(parseDiploma({title:'Астролог',school:'Школа',year:'2020',data:pdf}).year,2020);
});
test('the site has a label for every option and the migration only adds',()=>{
 assert.deepEqual(Object.keys(web.SPECIALTIES),[...SPECIALTIES]);assert.deepEqual(Object.keys(web.LANGUAGES),[...LANGUAGES]);assert.deepEqual(Object.keys(web.OFFERS),[...OFFER_KINDS]);
 const sql=readFileSync('apps/api/prisma/migrations/20261228190000_expert_profiles/migration.sql','utf8');assert.doesNotMatch(sql,/DROP|TRUNCATE|DELETE FROM/);for(const m of sql.matchAll(/ALTER TABLE "(\w+)"/g))assert.match(m[1],/^Expert/);
});
