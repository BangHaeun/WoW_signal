"""WOW SIGNAL Korean <-> alien language converter.

Run `python backend/lang.py` (or `python lang.py`) for an interactive CLI.
Only precomposed Hangul syllables are transformed; spaces and punctuation remain.
"""

CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
JONG = ('', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ',
        'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ',
        'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ')
FINAL_SPLIT = {
    'ㄳ': ('ㄱ', 'ㅅ'), 'ㄵ': ('ㄴ', 'ㅈ'), 'ㄶ': ('ㄴ', 'ㅎ'),
    'ㄺ': ('ㄹ', 'ㄱ'), 'ㄻ': ('ㄹ', 'ㅁ'), 'ㄼ': ('ㄹ', 'ㅂ'),
    'ㄽ': ('ㄹ', 'ㅅ'), 'ㄾ': ('ㄹ', 'ㅌ'), 'ㄿ': ('ㄹ', 'ㅍ'),
    'ㅀ': ('ㄹ', 'ㅎ'), 'ㅄ': ('ㅂ', 'ㅅ'),
}
FINAL_JOIN = {pair: final for final, pair in FINAL_SPLIT.items()}

BASE = 0xAC00
LAST = 0xD7A3

# A vowel is split at most ONCE. For simple vowels, use it twice.
SPLIT = {
    'ㅐ': ('ㅏ', 'ㅣ'), 'ㅔ': ('ㅓ', 'ㅣ'),
    'ㅒ': ('ㅑ', 'ㅣ'), 'ㅖ': ('ㅕ', 'ㅣ'),
    'ㅘ': ('ㅗ', 'ㅏ'), 'ㅝ': ('ㅜ', 'ㅓ'),
    'ㅚ': ('ㅗ', 'ㅣ'), 'ㅟ': ('ㅜ', 'ㅣ'), 'ㅢ': ('ㅡ', 'ㅣ'),
    'ㅙ': ('ㅗ', 'ㅐ'), 'ㅞ': ('ㅜ', 'ㅔ'),
}
FLIP = {
    'ㅏ': 'ㅜ', 'ㅜ': 'ㅏ', 'ㅗ': 'ㅓ', 'ㅓ': 'ㅗ',
    'ㅠ': 'ㅑ', 'ㅑ': 'ㅠ', 'ㅛ': 'ㅕ', 'ㅕ': 'ㅛ',
    'ㅡ': 'ㅣ', 'ㅣ': 'ㅡ',
    # The plan does not define diagonal flips for ㅐ and ㅔ when
    # they appear as second components of ㅙ and ㅞ.
    # Preserve them unchanged rather than silently inventing a flip.
    'ㅐ': 'ㅐ', 'ㅔ': 'ㅔ',
}


def split_syllable(ch: str) -> tuple[str, str, str]:
    """Return (initial, vowel, final) for one precomposed Hangul syllable."""
    if len(ch) != 1 or not (BASE <= ord(ch) <= LAST):
        raise ValueError(f'한글 완성형 음절이 아닙니다: {ch!r}')
    n = ord(ch) - BASE
    return CHO[n // 588], JUNG[(n % 588) // 28], JONG[n % 28]


def combine_syllable(initial: str, vowel: str, final: str = '') -> str:
    return chr(BASE + (CHO.index(initial) * 21 + JUNG.index(vowel)) * 28 + JONG.index(final))


def _pairs() -> dict[tuple[str, str], str]:
    mapping = {}
    for original in JUNG:
        a, b = SPLIT.get(original, (original, original))
        pair = (FLIP[a], FLIP[b])
        if pair in mapping:
            raise RuntimeError(f'역변환 충돌: {mapping[pair]} / {original}')
        mapping[pair] = original
    return mapping


REVERSE = _pairs()


def encode(korean: str) -> str:
    """Convert Korean text to alien text, preserving non-Hangul characters."""
    out = []
    for ch in korean:
        if not (BASE <= ord(ch) <= LAST):
            out.append(ch)
            continue
        initial, vowel, final = split_syllable(ch)
        a, b = SPLIT.get(vowel, (vowel, vowel))
        final_a, final_b = FINAL_SPLIT.get(final, ('', final))
        out.append(combine_syllable(initial, FLIP[a], final_a))
        out.append(combine_syllable('ㄹ', FLIP[b], final_b))
    return ''.join(out)


def _decode_word(word: str) -> str:
    """Decode a single alien word. Raises ValueError on invalid structure."""
    if not word or len(word) % 2:
        raise ValueError('외계어 음절 수가 짝수가 아닙니다')
    result = []
    for i in range(0, len(word), 2):
        first, second = word[i:i + 2]
        try:
            initial, va, final_a = split_syllable(first)
            shadow_initial, vb, final_b = split_syllable(second)
        except ValueError as exc:
            raise ValueError(f'{i // 2 + 1}번째 음절 쌍에 한글이 아닌 문자가 있습니다') from exc
        if shadow_initial != 'ㄹ':
            raise ValueError(f'{i // 2 + 1}번째 음절 쌍의 그림자 구조가 잘못되었습니다')
        original = REVERSE.get((va, vb))
        if original is None:
            raise ValueError(f'{i // 2 + 1}번째 음절 쌍의 모음 조합이 규칙에 없습니다')
        if final_a:
            final = FINAL_JOIN.get((final_a, final_b))
            if final is None:
                raise ValueError('겹받침 조합이 규칙에 없습니다')
        else:
            if final_b in FINAL_SPLIT:
                raise ValueError('겹받침은 두 음절에 분리해야 합니다')
            final = final_b
        result.append(combine_syllable(initial, original, final))
    return ''.join(result)


def is_alien_word(word: str) -> bool:
    try:
        _decode_word(word)
        return True
    except ValueError:
        return False


def decode(alien: str) -> str:
    """Decode alien text, preserving whitespace/punctuation.

    Raises ValueError if any Hangul run is not a valid alien word.
    """
    import re
    pieces = re.findall(r'[가-힣]+|[^가-힣]+', alien)
    return ''.join(_decode_word(p) if p[0] >= '가' and p[0] <= '힣' else p for p in pieces)


def main() -> None:
    print('WOW SIGNAL 외계어 변환기')
    print('1: 한국어 -> 외계어 | 2: 외계어 -> 한국어 | q: 종료')
    while True:
        try:
            mode = input('\n모드 (1/2/q): ').strip().lower()
            if mode in ('q', 'quit', 'exit'):
                break
            if mode not in ('1', '2'):
                print('1, 2, q 중 하나를 입력하세요.')
                continue
            value = input('문장 입력: ')
            if mode == '1':
                translated = encode(value)
                print('외계어:', translated)
                print('역변환 확인:', decode(translated))
            else:
                translated = decode(value)
                print('한국어:', translated)
                print('재변환 확인:', encode(translated))
        except ValueError as exc:
            print('변환 실패:', exc)
        except (KeyboardInterrupt, EOFError):
            print('\n종료합니다.')
            break

