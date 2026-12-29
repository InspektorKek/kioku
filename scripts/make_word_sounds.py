"""Makes the recordings of the kanji course's words from Tofugu's collection.

Source: https://github.com/tofugu/japanese-vocabulary-pronunciation-audio (CC BY-SA 4.0), folder lib/mp3.
Changes: the same loudness for all of them, silence cut at both ends, AAC instead of MP3. The result keeps the licence.
Usage: python3 scripts/make_word_sounds.py <folder with the mp3 files>   (needs ffmpeg)
"""
import array, math, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).parent.parent
SOUNDS = ROOT / 'assets' / 'words'
INDEX = ROOT / 'src' / 'data' / 'wordSounds.ts'
RATE = 44100
TARGET = 0.1  # -20 dB, measured where the voice is heard
WINDOW = RATE // 100


def words():
    text = ''.join((ROOT / f'src/courses/kanjiTable{i}.ts').read_text() for i in (1, 2))
    return [line.split('|')[:2] for line in re.findall(r'(?m)^`?(?:  `)?w ([^\n`]*)', text)]


def convert(source, target):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', source, '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    samples = array.array('h', raw)
    level = [math.sqrt(sum(x * x for x in samples[i:i + WINDOW]) / WINDOW) / 32768 for i in range(0, len(samples) - WINDOW, WINDOW)]
    top = max(level)
    heard = [i for i, x in enumerate(level) if x > top * 0.02]
    start, end = max(0, heard[0] - 4) / 100, (min(len(level), heard[-1] + 12)) / 100
    voice = [x for x in level if x > top * 0.1]
    gain = TARGET / math.sqrt(sum(x * x for x in voice) / len(voice))
    filters = f'atrim={start}:{end},asetpts=N/SR/TB,volume={gain:.3f},alimiter=limit=0.9:level=false,afade=t=in:d=0.01,areverse,afade=t=in:d=0.03,areverse'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', source, '-af', filters, '-ac', '1', '-ar', str(RATE), '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '64k', target], check=True)


def main(folder):
    SOUNDS.mkdir(parents=True, exist_ok=True)
    found = []
    for word, reading in words():
        source = Path(folder) / f'{word}【{reading}】.mp3'
        if source.exists():
            found.append((word, reading, source, SOUNDS / ('-'.join(f'{ord(sign):x}' for sign in word) + '.m4a')))
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda item: convert(str(item[2]), str(item[3])), found))
    lines = [f"  '{word}|{reading}': require('../../assets/words/{target.name}')," for word, reading, _, target in found]
    INDEX.write_text('\n'.join([
        '/** Words of the kanji course said by native speakers. Made by scripts/make_word_sounds.py from recordings of Tofugu, CC BY-SA 4.0. */',
        'const SOUNDS: Record<string, number> = {', *lines, '};', '',
        '/** A bundled recording, or undefined when there is none. The reading decides too: 一日 can be ついたち or いちにち. */',
        'export const wordSound = (word: string, reading: string): number | undefined => SOUNDS[`${word}|${reading}`];', '']))
    print(len(found), 'recordings')


main(sys.argv[1])
