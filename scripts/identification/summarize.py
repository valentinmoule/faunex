"""Score the frozen comparison set. No app writes, no additional AI calls."""
import csv, glob, json, math, re, unicodedata
from pathlib import Path


def fold(value):
    return re.sub(r'[^a-z]+', ' ', unicodedata.normalize('NFD', str(value or '')).encode('ascii', 'ignore').decode().lower()).strip()


def binomial(value):
    parts = fold(value).split()
    return ' '.join(parts[:2]) if len(parts) >= 2 and parts[1] not in ('sp', 'spp') else ''


def matches(result, row):
    if result.get('real') is False:
        return False
    scientific = binomial(result.get('sci'))
    expected = binomial(row['scientific_name'])
    # A shared vernacular cannot excuse a different species binomial.
    if scientific and expected:
        return scientific == expected
    return bool(fold(result.get('name'))) and fold(result.get('name')) == fold(row['animal_name'])


def quantile(values, q):
    if not values: return None
    values = sorted(values)
    return values[min(len(values) - 1, math.floor(len(values) * q))]


def price(model, usage, catalogue):
    """Estimated credits from usage + catalogue, not a billing invoice."""
    p = catalogue['pricing']
    def rate(direction, key):
        return float(p.get(direction, {}).get(key, {}).get('tiers', [{}])[0].get('cost', 0))
    if model.startswith('anthropic/'):
        ordinary = usage.get('input_tokens', 0)
        cached = usage.get('cache_read_input_tokens', 0)
        written = usage.get('cache_creation_input_tokens', 0)
        output = usage.get('output_tokens', 0)
        return ordinary * rate('input','text') + cached * rate('input','cache_read') + written * rate('input','cache_write') + output * rate('output','text')
    incoming = usage.get('prompt_tokens', usage.get('input_tokens', 0))
    details = usage.get('prompt_tokens_details', usage.get('input_tokens_details', {})) or {}
    cached = details.get('cached_tokens', 0)
    written = details.get('cache_write_tokens', 0) if 'cache_write' in p.get('input', {}) else 0
    ordinary = max(0, incoming - cached - written)
    output = usage.get('completion_tokens', usage.get('output_tokens', 0))
    return ordinary * rate('input','text') + cached * rate('input','cache_read') + written * rate('input','cache_write') + output * rate('output','text')


def main():
    rows = {r['id']: r for r in csv.DictReader(open('bench.csv'))}
    catalogue = {m['id']: m for m in json.load(open('model-catalog.json'))['data']}
    summaries = []
    for f in sorted(glob.glob('res-compare-*.json')):
        model = Path(f).stem.removeprefix('res-compare-').replace('--','/')
        results = json.load(open(f)); totals = {'error': [0,0], 'correct': [0,0]}
        times, costs = [], []; wrong_high = 0; high = 0; errors = []; scored = {}; generic = 0; older = 0
        for identifier, result in results.items():
            if identifier not in rows: continue
            if result.get('error'):
                errors.append({'id': identifier, 'error': result['error']}); continue
            row = rows[identifier]; correct = matches(result,row)
            totals[row['kind']][0] += int(correct); totals[row['kind']][1] += 1
            scored[identifier] = correct
            older += int(binomial(result.get('sci')) == binomial(row['scientific_name']) or fold(result.get('name')) == fold(row['animal_name']))
            times.append(result['ms'])
            if result.get('usage'): costs.append(price(model,result['usage'],catalogue[model]))
            generic += int(not binomial(result.get('sci')))
            if (result.get('conf') or 0) >= 85:
                high += 1; wrong_high += int(not correct)
        summaries.append({'model': model, 'attempted': len(results), 'successful': len(times), 'groups': totals, 'matched': sum(x[0] for x in totals.values()), 'legacy_matched': older, 'p50_ms': quantile(times,.5), 'p90_ms': quantile(times,.9), 'estimated_credits': sum(costs), 'estimated_credits_per_success': sum(costs)/len(costs) if costs else None, 'usage_records': len(costs), 'generic': generic, 'confident_wrong': wrong_high, 'confident_total': high, 'errors': errors, 'scored': scored})
    json.dump(summaries,open('summary.json','w'),ensure_ascii=False,indent=2)
    for s in summaries:
        printable = {k:v for k,v in s.items() if k not in ('scored','errors')}
        print(json.dumps(printable,ensure_ascii=False));
        if s['errors']: print('Errors:',s['errors'][:5])

if __name__ == '__main__': main()
