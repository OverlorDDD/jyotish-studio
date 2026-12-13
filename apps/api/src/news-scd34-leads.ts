/** SCD34 discovery leads, NOT runtime approval or live yield evidence.
 * Index results screened by topic; identity, language, dates, rights and
 * actual accepted yield must be re-qualified via official APIs on Oracle. */
import type {Topic} from './news-domain.ts';
import type {RssSource} from './news-sources.ts';
export type VideoLead={key:string;id:string;publisher:string;topic:Topic;provenance:'public_channel_page'|'vidiq_index';url:string};
export const SCD34_VIDEO_LEADS:readonly VideoLead[]=[
 {
  "key": "joni-patry",
  "id": "UCzQ5JiuXVX3enojkU3Plalw",
  "publisher": "Joni Patry Astrology",
  "topic": "jyotish",
  "provenance": "public_channel_page",
  "url": "https://www.youtube.com/channel/UCzQ5JiuXVX3enojkU3Plalw"
 },
 {
  "key": "amrita-astro",
  "id": "UCM7UnDj_L5jBnSXpcDWI9tg",
  "publisher": "Amrita Astro",
  "topic": "jyotish",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCM7UnDj_L5jBnSXpcDWI9tg"
 },
 {
  "key": "simmaa",
  "id": "UChZpCRT_Pe5Ys9eLvNE5_kg",
  "publisher": "SIMMAA",
  "topic": "jyotish",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UChZpCRT_Pe5Ys9eLvNE5_kg"
 },
 {
  "key": "astrofriend",
  "id": "UCPSnSVFniZJqkpfJy76uyNA",
  "publisher": "AstroFriend Santosh Santoshi",
  "topic": "jyotish",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCPSnSVFniZJqkpfJy76uyNA"
 },
 {
  "key": "lavbhushan",
  "id": "UCBkAMJzvg3bOj5awLDFGOcQ",
  "publisher": "Acharya Lavbhushan",
  "topic": "jyotish",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCBkAMJzvg3bOj5awLDFGOcQ"
 },
 {
  "key": "hindu-calculator",
  "id": "UCgDQ1iWbI3jE3BXPQ9WrdeQ",
  "publisher": "Hindu Calculator",
  "topic": "jyotish",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCgDQ1iWbI3jE3BXPQ9WrdeQ"
 },
 {
  "key": "pam-gregory",
  "id": "UCwt5n0rp6dlApiUcHJbO8Vg",
  "publisher": "Pam Gregory",
  "topic": "astrology",
  "provenance": "public_channel_page",
  "url": "https://www.youtube.com/channel/UCwt5n0rp6dlApiUcHJbO8Vg"
 },
 {
  "key": "nataliia-klymenko",
  "id": "UC_pPTMUIFB-0QfoYMTnqewA",
  "publisher": "АСТРОЛОГ НАТАЛІЯ КЛИМЕНКО",
  "topic": "astrology",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC_pPTMUIFB-0QfoYMTnqewA"
 },
 {
  "key": "astrogems",
  "id": "UC0hhHJ09t4JWOVpEqu7DZFg",
  "publisher": "Astrogems Official",
  "topic": "astrology",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC0hhHJ09t4JWOVpEqu7DZFg"
 },
 {
  "key": "astrological-tarot",
  "id": "UCR0tLRYHon2rTxrzDxsScAw",
  "publisher": "Astrological Tarot",
  "topic": "tarot",
  "provenance": "public_channel_page",
  "url": "https://www.youtube.com/channel/UCR0tLRYHon2rTxrzDxsScAw"
 },
 {
  "key": "raya-colorado",
  "id": "UCA9u6J1rPV-Y0sstYniBimg",
  "publisher": "Raya Colorado",
  "topic": "tarot",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCA9u6J1rPV-Y0sstYniBimg"
 },
 {
  "key": "aylan-tarot",
  "id": "UC8ey2gcNxqvmCSBiRiR1Asg",
  "publisher": "AylanTarot",
  "topic": "tarot",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC8ey2gcNxqvmCSBiRiR1Asg"
 },
 {
  "key": "kassandra",
  "id": "UCX32D3gKXENrhOXdZjWWtMA",
  "publisher": "Yoga with Kassandra",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCX32D3gKXENrhOXdZjWWtMA"
 },
 {
  "key": "breathe-flow",
  "id": "UCbfPq-uRqonJQli41muSLeQ",
  "publisher": "Breathe and Flow",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCbfPq-uRqonJQli41muSLeQ"
 },
 {
  "key": "boho-beautiful",
  "id": "UCWN2FPlvg9r-LnUyepH9IaQ",
  "publisher": "Boho Beautiful Yoga",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCWN2FPlvg9r-LnUyepH9IaQ"
 },
 {
  "key": "charlie-follows",
  "id": "UC5HdAapbvqWN65GIqpWWL3Q",
  "publisher": "Charlie Follows",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC5HdAapbvqWN65GIqpWWL3Q"
 },
 {
  "key": "kinoyoga",
  "id": "UCH-81uaxCwAAaSgxRtxMkxg",
  "publisher": "KinoYoga",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCH-81uaxCwAAaSgxRtxMkxg"
 },
 {
  "key": "prashantj",
  "id": "UCp8TSIgLoBWsPS1knyeFhaw",
  "publisher": "Prashantj yoga",
  "topic": "yoga",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCp8TSIgLoBWsPS1knyeFhaw"
 },
 {
  "key": "heartfulness",
  "id": "UCoG2o8WtvYh8sCS40pUFtCg",
  "publisher": "heartfulness",
  "topic": "meditation",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCoG2o8WtvYh8sCS40pUFtCg"
 },
 {
  "key": "jason-stephenson",
  "id": "UCqPYhcdFgrlUXiGmPRAej1w",
  "publisher": "Jason Stephenson - Guided Sleep Meditation",
  "topic": "meditation",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCqPYhcdFgrlUXiGmPRAej1w"
 },
 {
  "key": "great-meditation",
  "id": "UCN4vyryy6O4GlIXcXTIuZQQ",
  "publisher": "Great Meditation",
  "topic": "meditation",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCN4vyryy6O4GlIXcXTIuZQQ"
 },
 {
  "key": "rising-higher",
  "id": "UCm1PrIQ1VmHHXAc8UlZTS9Q",
  "publisher": "Rising Higher Meditation",
  "topic": "meditation",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCm1PrIQ1VmHHXAc8UlZTS9Q"
 },
 {
  "key": "headspace",
  "id": "UC3JhfsgFPLSLNEROQCdj-GQ",
  "publisher": "Headspace",
  "topic": "meditation",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC3JhfsgFPLSLNEROQCdj-GQ"
 },
 {
  "key": "acharya-prashant",
  "id": "UCkuZJIhMYCnOa0dnWeHuN2w",
  "publisher": "Acharya Prashant",
  "topic": "vedic",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCkuZJIhMYCnOa0dnWeHuN2w"
 },
 {
  "key": "isha-foundation",
  "id": "UCgaiWfiix1zaQS6Mn5SIw2g",
  "publisher": "Isha Foundation",
  "topic": "vedic",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCgaiWfiix1zaQS6Mn5SIw2g"
 },
 {
  "key": "sadhguru",
  "id": "UCcYzLCs3zrQIBVHYA1sK2sw",
  "publisher": "Sadhguru",
  "topic": "vedic",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCcYzLCs3zrQIBVHYA1sK2sw"
 },
 {
  "key": "school-of-life",
  "id": "UC7IcJI8PUf5Z3zKxnZvTBog",
  "publisher": "The School of Life",
  "topic": "self-development",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC7IcJI8PUf5Z3zKxnZvTBog"
 },
 {
  "key": "ali-abdaal",
  "id": "UCoOae5nYA7VqaXzerajD0lg",
  "publisher": "Ali Abdaal",
  "topic": "self-development",
  "provenance": "public_channel_page",
  "url": "https://www.youtube.com/channel/UCoOae5nYA7VqaXzerajD0lg"
 },
 {
  "key": "mel-robbins",
  "id": "UCk2U-Oqn7RXf-ydPqfSxG5g",
  "publisher": "Mel Robbins",
  "topic": "self-development",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCk2U-Oqn7RXf-ydPqfSxG5g"
 },
 {
  "key": "mark-manson",
  "id": "UC0TnW9acNxqeojxXDMbohcA",
  "publisher": "Mark Manson",
  "topic": "self-development",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC0TnW9acNxqeojxXDMbohcA"
 },
 {
  "key": "jay-shetty",
  "id": "UCbk_QsfaFZG6PdQeCvaYXJQ",
  "publisher": "Jay Shetty Podcast",
  "topic": "self-development",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCbk_QsfaFZG6PdQeCvaYXJQ"
 },
 {
  "key": "astrum",
  "id": "UC-9b7aDP6ZN0coj9-xFnrtw",
  "publisher": "Astrum",
  "topic": "astronomy",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC-9b7aDP6ZN0coj9-xFnrtw"
 },
 {
  "key": "pbs-space-time",
  "id": "UC7_gcs09iThXybpVgjHZ_7g",
  "publisher": "PBS Space Time",
  "topic": "astronomy",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UC7_gcs09iThXybpVgjHZ_7g"
 },
 {
  "key": "startalk",
  "id": "UCqoAEDirJPjEUFcF2FklnBA",
  "publisher": "StarTalk",
  "topic": "astronomy",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCqoAEDirJPjEUFcF2FklnBA"
 },
 {
  "key": "nasa-goddard",
  "id": "UCAY-SMFNfynqz1bdoaV8BeQ",
  "publisher": "NASA Goddard",
  "topic": "astronomy",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCAY-SMFNfynqz1bdoaV8BeQ"
 },
 {
  "key": "video-from-space",
  "id": "UCVTomc35agH1SM6kCKzwW_g",
  "publisher": "VideoFromSpace",
  "topic": "astronomy",
  "provenance": "vidiq_index",
  "url": "https://www.youtube.com/channel/UCVTomc35agH1SM6kCKzwW_g"
 },
 {"key":"tom-merrick","id":"UCU0DZhN-8KFLYO6beSaYljg","publisher":"Tom Merrick","topic":"self-development","provenance":"public_channel_page","url":"https://www.youtube.com/channel/UCU0DZhN-8KFLYO6beSaYljg"},
 {"key":"dani-winks","id":"UCpM60r4RK7iujlilkQyeC8g","publisher":"Dani Winks Flexibility","topic":"self-development","provenance":"public_channel_page","url":"https://www.youtube.com/channel/UCpM60r4RK7iujlilkQyeC8g"}
];
/** Official publisher-listed endpoints, probe only. No new text source is activated here. */
export const SCD34_TEXT_LEADS:readonly RssSource[]=[
 {key:'scd34-jpl-news',name:'NASA JPL',url:'https://www.jpl.nasa.gov/feeds/news/',hint:'astronomy',kind:'news',allowSnippet:false},
 {key:'scd34-cneos',name:'NASA CNEOS',url:'https://cneos.jpl.nasa.gov/feed/news.xml',hint:'astronomy',kind:'news',allowSnippet:false},
 {key:'scd34-iau-press',name:'International Astronomical Union',url:'https://www.iau.org/news/pressreleases/feed/',hint:'astronomy',kind:'news',allowSnippet:false},
 {key:'scd34-iau-announcements',name:'International Astronomical Union',url:'https://www.iau.org/news/announcements/feed/',hint:'astronomy',kind:'news',allowSnippet:false},
];
/** Candidate title queries, not evidence for astrological or medical claims. */
export const SCD34_RESEARCH_LEADS:readonly {key:string;id:string;topic:Topic}[]=[
 {key:'pranayama',id:'pranayama',topic:'yoga'},
 {key:'mindfulness-intervention',id:'mindfulness intervention',topic:'meditation'},
 {key:'self-compassion',id:'self compassion',topic:'self-development'},
 {key:'exoplanets',id:'exoplanet',topic:'astronomy'},
 {key:'vedanta',id:'vedanta',topic:'vedic'}
];
export const scd34ExpansionEnabled=(env=process.env)=>env.NEWS_SCD34_EXPANSION_ENABLED==='1';
export const SCD34_VIDEO_SLOTS=8;
export const SCD34_MAX_VIDEO_CHANNELS=100;
export const SCD34_VIDEO_INTERVAL_MS=4*3600000;
