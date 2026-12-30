"""One-time check of the bot in both Telegram channels, then one first post in each.
The token is read from the environment and is never printed. Nothing is posted unless both channels pass."""
import json, os, sys, urllib.error, urllib.request

TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip()
POSTS = {
    '@galaxiora_ua': (
        '<b>Карта 2027 року: Справедливість</b>\n\n'
        '2+0+2+7 = 11. Під цим номером у Таро сидить жінка з мечем і терезами.\n\n'
        'Щоб знайти свою карту, додайте до цифр року цифри дня й місяця народження. '
        '14 липня дає 23, а 2+3 = 5: Ієрофант.\n\nЯка вийшла у вас?\n\n'
        'https://galaxiora.com/uk/news/karta-2027-roku-spravedlyvist-iak-porakhuvaty-svoiu-af0ab29f'),
    '@galaxiora_en': (
        '<b>The card of 2027 is Justice</b>\n\n'
        '2+0+2+7 = 11. In the Tarot that number belongs to a woman with a sword and scales.\n\n'
        'To find your own card, add the digits of your day and month of birth to the digits of the year. '
        '14 July gives 23, and 2+3 = 5: the Hierophant.\n\nWhich card did you get?\n\n'
        'https://galaxiora.com/en/news/the-card-of-2027-is-justice-how-to-work-out-your-own-af0ab29f'),
}


def note(kind, text):
    print(f'::{kind} title=Telegram::' + text.replace(TOKEN or '\0', '***').replace('\n', ' '))


def call(method, **data):
    request = urllib.request.Request(f'https://api.telegram.org/bot{TOKEN}/{method}',
                                     json.dumps(data).encode(), {'content-type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        try:
            return json.load(error)
        except ValueError:
            return {'ok': False, 'description': f'HTTP {error.code}'}
    except OSError as error:
        return {'ok': False, 'description': type(error).__name__}


def main():
    if not TOKEN:
        note('error', 'TELEGRAM_BOT_TOKEN is empty or missing')
        return 1
    me = call('getMe')
    if not me.get('ok'):
        note('error', 'token refused: ' + str(me.get('description')))
        return 1
    bot = me['result']
    note('notice', 'token accepted, bot @' + bot['username'])
    ready = True
    for chat in POSTS:
        member = call('getChatMember', chat_id=chat, user_id=bot['id'])
        info = member.get('result', {})
        can = info.get('status') == 'administrator' and info.get('can_post_messages') is True
        ready = ready and can
        note('notice' if can else 'error', f"{chat}: status {info.get('status') or member.get('description')}, can post: {can}")
    if not ready:
        return 1
    failed = 0
    for chat, text in POSTS.items():
        sent = call('sendMessage', chat_id=chat, text=text, parse_mode='HTML')
        if sent.get('ok'):
            note('notice', f"{chat}: posted, message {sent['result']['message_id']}")
        else:
            failed = 1
            note('error', f"{chat}: not posted, {sent.get('description')}")
    return failed


sys.exit(main())
