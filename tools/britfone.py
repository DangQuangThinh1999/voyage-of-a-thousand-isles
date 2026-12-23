# Chuyển Britfone (từ điển phát âm Anh-Anh, MIT, github.com/JoseLlarena/Britfone) sang kiểu phiên âm của app:
# ɛ→e, ɛə→eə, ɐ→ʌ, ɹ→r, g→ɡ; dấu trọng âm dời về đầu âm tiết (trước cụm phụ âm đầu hợp lệ: /kənˈtrəʊl/); từ 1 âm tiết bỏ dấu.
# Chạy: python3 -I tools/britfone.py <britfone.csv> data/sources/britfone-uk.json
import json, sys
MAP = {'ɛ': 'e', 'ɛə': 'eə', 'ɐ': 'ʌ', 'ɹ': 'r', 'g': 'ɡ'}
VOW = {'aɪ','aʊ','eɪ','i','iː','uː','æ','ʌ','ɑː','ɒ','ɔɪ','ɔː','ə','əʊ','e','eə','ɜː','ɪ','ɪə','ʊ','ʊə'}
ONSET = {'pl','pr','bl','br','tr','tw','dr','dw','kl','kr','kw','ɡl','ɡr','ɡw','fl','fr','θr','θw','ʃr','sl','sw','sp','st','sk','sm','sn',
         'spl','spr','str','skr','skw','skl','pj','bj','tj','dj','kj','ɡj','mj','nj','fj','vj','hj','lj','sj','spj','stj','skj'}
def legal(cs):
    if not cs: return True
    if len(cs) == 1: return cs[0] != 'ŋ'
    return ''.join(cs) in ONSET
def conv(ph):
    out, marks = [], []
    for p in ph:
        m = p[0] if p[0] in 'ˈˌ' else ''
        p = p[1:] if m else p
        out.append(MAP.get(p, p)); marks.append(m)
    if sum(1 for p in out if p in VOW) <= 1: return ''.join(out)
    res = list(out)
    ins = {}
    first = marks.index('ˈ') if 'ˈ' in marks else len(marks)
    for i, m in enumerate(marks):
        if not m or (m == 'ˌ' and i > first): continue  # trọng âm phụ sau trọng âm chính: từ điển Oxford/Cambridge không ghi
        j = i
        while j > 0 and out[j - 1] not in VOW and legal(out[j - 1:i]): j -= 1
        ins[j] = m
    return ''.join((ins.get(i, '') + p) for i, p in enumerate(res))
best = {}
for line in open(sys.argv[1], encoding='utf8'):
    if ',' not in line: continue
    head, ph = line.split(',', 1)
    w = head.split('(')[0].strip().lower(); ph = ph.split()
    if not w or not ph: continue
    stressed = any(p.startswith('ˈ') for p in ph)
    if w not in best or (stressed and not best[w][0]): best[w] = (stressed, conv(ph))
json.dump({w: v for w, (_, v) in sorted(best.items())}, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(best), 'words')
