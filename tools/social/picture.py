"""A cover from the site as a JPEG for Telegram; a Tarot card is laid over it when given.
python3 picture.py cover.webp out.jpg [card.webp]"""
import sys
from PIL import Image, ImageDraw, ImageFilter

cover = Image.open(sys.argv[1]).convert('RGB')
if len(sys.argv) > 3:
    card = Image.open(sys.argv[3]).convert('RGBA')
    height = round(cover.height * .84)
    card = card.resize((round(card.width * height / card.height), height), Image.LANCZOS)
    mask = Image.new('L', card.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, card.width - 1, card.height - 1), 20, fill=255)
    at = ((cover.width - card.width) // 2, (cover.height - height) // 2)
    shade = Image.new('L', cover.size, 0)
    shade.paste(170, (at[0] - 6, at[1] + 6, at[0] + card.width + 6, at[1] + height + 18))
    cover.paste((4, 4, 12), mask=shade.filter(ImageFilter.GaussianBlur(22)))
    cover.paste(card, at, mask)
cover.save(sys.argv[2], quality=92)
