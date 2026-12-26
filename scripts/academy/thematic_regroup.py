"""Rebuild species-per-lesson chapters as thematic multi-species lessons.

Reuses the reviewed questions verbatim (no new facts): each question keeps its
answer and explanation, names its animal in the prompt when it did not, and lesson
IDs are preserved so progress stays attached. Usage:
  python3 thematic_regroup.py current.json authored.json out.json
"""
import json, random, re, sys, unicodedata

KEEP_CHAPTERS = {1, 2, 10, 11, 14, 36, 37, 38, 39, 40, 41, 42}   # already thematic
TOPIC_LESSONS = {6: {7, 8, 9, 10}, 15: {10}, 16: {8, 9, 10}, 17: {10}, 18: {9, 10}, 19: {9, 10}, 22: {10},
                 24: {1, 10}, 25: {4, 9, 10}, 28: {4, 10}, 29: {5, 9, 10}}
THEMES = [
    ('identify', r"reconna|silhouette|plumage|pelage|caractère|détail|distingu|identif|ressembl|couleur|aspect|combinaison|portrait"),
    ('conservation', r"menac|protég|protection|déclin|conserv|disparu|braconn|réintrod"),
    ('diet', r"régime|menu|\bmange|nourri|proie|aliment|chass|captur|repas|broute|consomm"),
    ('repro', r"\bnids?\b|\bnich|œuf|reprod|\bpetits\b|\bjeunes\b|couvaison|\bcouve|\bponte|\bpond|naiss|gestation|parade|accoupl|larve|têtard|portée"),
    ('habitat', r"habitat|milieu|fréquent|rencontrer|paysage|territoire|gîte|\babri|terrier"),
]
# Portraits specific enough to become a "Who am I?" among the animals of the chapter (reviewed by hand).
PORTRAITS = {
    "Une queue rousse profondément fourchue et de longues ailes.", "Des ailes courtes et arrondies et une longue queue.",
    "De longues ailes et une queue en losange.", "De larges marques sombres en forme de moustaches.",
    "Un corps surtout brun sombre avec la calotte et la gorge crème.", "Un disque facial en forme de cœur",
    "Une tête ronde sans aigrettes et des yeux très sombres", "Une petite chouette trapue aux yeux jaunes et au dos ponctué de blanc",
    "Dessus bleu à bleu-vert et ventre orangé", "Bec noir, pattes noires, pieds jaunes", "Un bec et une plaque frontale blancs",
    "Il est fin et recourbé vers le haut", "Un bec rouge orangé avec une extrémité noire", "Plumage noir et blanc, long bec rouge orangé",
    "Une répétition de notes de type « tchip-tchap ».", "Une plage bleue barrée de noir sur l'aile.",
    "Deux bandes noires passant par les yeux", "Un corps allongé, une queue touffue et une bavette généralement blanche",
    "Un corps allongé, une queue touffue et une bavette généralement jaunâtre", "Une courte queue à bout noir et des oreilles à pinceaux",
    "Un masque noir et un pinceau noir et blanc au bout de la queue", "Une large queue aplatie et écailleuse",
    "Des nageoires pectorales très longues", "Une énorme tête rectangulaire et une mâchoire inférieure étroite",
    "Une tête sans bec marqué et une nageoire dorsale triangulaire", "Une coloration souvent brune et une tache sombre derrière l’œil",
    "Une crête dorsale, un fanon et une longue queue", "Des bandes verticales sombres et une première dorsale épineuse",
    "Une grande nageoire dorsale en forme de voile", "Un corps allongé avec une nageoire dorsale très en arrière",
    "Un poisson à peau sans écailles et à six barbillons", "Une tête large et un corps couvert de taches claires",
    "Fond sombre, bandes rouge orangé et taches blanches", "Une petite queue sur chaque aile postérieure",
    "Un thorax très sombre et des extrémités de pattes jaunes", "Des zones brun-roux sur l'avant du corps et un abdomen jaune et noir",
    "Gris bleuté à taches noires, avec de très longues antennes", "Dessus vert métallique et pattes orangées",
    "Des taches claires formant une croix", "Un corps élancé, des taches et des lignes noires sous les yeux",
    "Une bosse aux épaules et une tête massive",
}
# The old lessons opened with a text the questions could point to; thematic lessons do not.
INTRO_REFS = [(r"\s+(?:décrit|mentionné)e?s?\s+dans\s+l['’]intro(?:duction)?", ''), (r"\s+(?:described|mentioned)\s+in\s+the\s+introduction", '')]
TITLES = {
    'identify': [("Signes particuliers", "Distinguishing marks"), ("Portraits-robots", "Field sketches"), ("À première vue", "At first glance")],
    'diet': [("À table", "Dinner time"), ("Menus et techniques", "Menus and methods"), ("L'art de se nourrir", "The art of feeding")],
    'repro': [("Affaires de famille", "Family matters"), ("Nids, œufs et descendance", "Nests, eggs and offspring"), ("Générations futures", "Next generations")],
    'habitat': [("Chacun son territoire", "Home ground"), ("Adresses connues", "Known addresses"), ("Milieux de vie", "Living spaces")],
    'conservation': [("Fragiles équilibres", "Fragile balances"), ("Menaces et protection", "Threats and protection")],
    'behaviour': [("Modes de vie", "Ways of life"), ("Comportements", "Behaviour"), ("Habitudes de terrain", "Field habits"), ("Drôles de mœurs", "Curious habits"), ("Secrets de survie", "Survival secrets")],
    'truefalse': [("Vrai ou intox ?", "Fact or fiction?"), ("Info ou intox ?", "True or tall tale?")],
    'mixed': [("Regards croisés", "Cross-checks"), ("Tour d'horizon", "The big picture"), ("Le grand mélange", "The great mix"), ("Dernières pistes", "Final leads"), ("Pêle-mêle", "Mixed bag")],
}
LEADS = {
    'identify': ("Les critères qui évitent les confusions sur le terrain.", "The marks that prevent mix-ups in the field."),
    'diet': ("Qui mange quoi, et surtout comment.", "Who eats what, and above all how."),
    'repro': ("Nids, portées et stratégies pour assurer la relève.", "Nests, broods and strategies to raise the next generation."),
    'habitat': ("À chaque animal son milieu : encore faut-il savoir lequel.", "Every animal has its ground: the trick is knowing which."),
    'conservation': ("Ce qui fragilise ces espèces, et ce qui les aide vraiment.", "What weakens these species, and what truly helps them."),
    'behaviour': ("Des comportements à décoder, espèce par espèce.", "Behaviour to decode, species by species."),
    'truefalse': ("Cinq affirmations, aucune évidente : à toi de trancher.", "Five statements, none obvious: your call."),
    'mixed': ("Plusieurs espèces, plusieurs angles : garde l'œil ouvert.", "Several species, several angles: stay sharp."),
}

def theme_of(q):
    text = q['prompt'].lower()
    for name, pattern in THEMES:
        if re.search(pattern, text): return name
    return 'behaviour'

def take(pool, n, per_source=1):
    """n questions from as many different animals as possible."""
    chosen, counts = [], {}
    for limit in (per_source, per_source + 1, 5):
        for q in list(pool):
            if len(chosen) == n: break
            if counts.get(q['_src'], 0) < limit:
                chosen.append(q); pool.remove(q); counts[q['_src']] = counts.get(q['_src'], 0) + 1
    return chosen

def listing(names, english):
    names = list(dict.fromkeys(names))
    if len(names) == 1: return names[0]
    return ', '.join(names[:-1]) + (' and ' if english else ' et ') + names[-1]

def fold(text):
    return unicodedata.normalize('NFD', text.lower()).encode('ascii', 'ignore').decode()

def named(prompt, subject):
    """True when the prompt already says which animal it is about."""
    words = [w for w in re.findall(r"[a-z]+", fold(subject)) if len(w) >= 4 and w not in ('dans', 'avec', 'pour', 'with', 'from', 'common')]
    stems = [w[:max(4, len(w) - 2)] for w in words] or [fold(subject)]
    return any(stem in fold(prompt) for stem in stems)

def with_subject(q):
    """Old app versions show the prompt only, so the animal is written into it rather than kept aside."""
    out = {k: v for k, v in q.items() if not k.startswith('_')}
    if not q['prompt'].startswith('Qui suis-je'):
        if not named(q['prompt'], q['_fr']): out['prompt'] = f"{q['_fr']} — {q['prompt']}"
        if not named(q['prompt_en'], q['_en']): out['prompt_en'] = f"{q['_en']} — {q['prompt_en']}"
    return out

def who_am_i(q, chapter, slots, rng):
    """Turn a portrait question around: the description becomes the clue, the animals of the chapter the choices."""
    others = [chapter['lessons'][i] for i in slots if i != q['_src']]
    picks = rng.sample(others, 3); position = rng.randrange(4)
    fr = [l['title'] for l in picks]; en = [l['title_en'] for l in picks]
    fr.insert(position, q['_fr']); en.insert(position, q['_en'])
    clue_fr = q['options'][q['correct']].rstrip('.'); clue_en = q['options_en'][q['correct']].rstrip('.')
    return {**q, 'prompt': f"Qui suis-je ? « {clue_fr} »", 'prompt_en': f"Who am I? “{clue_en}”",
            'options': fr, 'options_en': en, 'correct': position,
            'explanation': f"{q['_fr']}. {q['explanation']}", 'explanation_en': f"{q['_en']}. {q['explanation_en']}"}

def regroup(chapter, number, rng):
    topics = TOPIC_LESSONS.get(number, set())
    slots = [i for i in range(len(chapter['lessons'])) if i + 1 not in topics]
    pool = []
    for i in slots:
        lesson = chapter['lessons'][i]
        for q in lesson['questions']:
            if q['type'] not in ('mcq', 'boolean'): return chapter
            q = dict(q)
            for key in ('prompt', 'prompt_en'):
                for pattern, repl in INTRO_REFS: q[key] = re.sub(pattern, repl, q[key], flags=re.I)
            assert not re.search(r"introduction\b", q['prompt_en'], re.I) or 'introduc' in q['options_en'][q['correct']].lower() or number in (16, 25, 26, 20, 33), q['prompt_en']
            pool.append({**q, '_fr': lesson['title'], '_en': lesson['title_en'], '_src': i, '_theme': theme_of(q)})
    rng.shuffle(pool)
    groups = []
    # One rapid-fire true/false round per chapter, balanced so "False" is never a safe bet.
    booleans = [q for q in pool if q['type'] == 'boolean']
    right, wrong = [q for q in booleans if q['correct'] == 0], [q for q in booleans if q['correct'] == 1]
    if len(slots) >= 8 and len(right) >= 3 and len(wrong) >= 3:
        picked = take(wrong, 3) + take([q for q in right], 2)
        for q in picked: pool.remove(q)
        groups.append(('truefalse', picked))
    by_theme = {}
    for q in pool: by_theme.setdefault(q['_theme'], []).append(q)
    leftovers = []
    for name, items in sorted(by_theme.items(), key=lambda kv: -len(kv[1])):
        while len(items) >= 5: groups.append((name, take(items, 5)))
        leftovers += items
    while leftovers: groups.append(('mixed', take(leftovers, 5)))
    assert len(groups) == len(slots), (number, len(groups), len(slots))
    # Open on identification, then alternate themes so two neighbours never feel alike.
    groups.sort(key=lambda g: 0 if g[0] == 'identify' else 1)
    ordered, rest = [groups[0]], groups[1:]
    while rest:
        nxt = next((g for g in rest if g[0] != ordered[-1][0]), rest[0]); rest.remove(nxt); ordered.append(nxt)
    used = {}
    lessons = list(chapter['lessons'])
    for slot, (name, questions) in zip(slots, ordered):
        n = used.get(name, 0); used[name] = n + 1
        titles = TITLES[name]; fr, en = titles[n % len(titles)]
        if n >= len(titles): fr, en = f"{fr} · {n // len(titles) + 1}", f"{en} · {n // len(titles) + 1}"
        portrait = next((q for q in questions if q['type'] == 'mcq' and q['options'][q['correct']] in PORTRAITS), None)
        if portrait: questions[questions.index(portrait)] = who_am_i(portrait, chapter, slots, rng)
        rng.shuffle(questions)
        lead_fr, lead_en = LEADS[name]
        lessons[slot] = {
            'id': chapter['lessons'][slot]['id'], 'title': fr, 'title_en': en,
            'intro': f"{lead_fr} Au programme : {listing([q['_fr'] for q in questions], False)}.",
            'intro_en': f"{lead_en} Featuring: {listing([q['_en'] for q in questions], True)}.",
            'questions': [with_subject(q) for q in questions],
        }
    return {**chapter, 'lessons': lessons}

def main(src, authored_path, out):
    content = json.load(open(src)); authored = json.load(open(authored_path)); rng = random.Random(20261226)
    chapters = []
    for number, chapter in enumerate(content['chapters'], 1):
        if str(number) in authored:
            new = authored[str(number)]; assert len(new) == len(chapter['lessons'])
            chapter = {**chapter, 'lessons': [{'id': old['id'], **lesson} for old, lesson in zip(chapter['lessons'], new)]}
        elif number not in KEEP_CHAPTERS:
            chapter = regroup(chapter, number, rng)
        chapters.append(chapter)
    before = [l['id'] for c in content['chapters'] for l in c['lessons']]
    after = [l['id'] for c in chapters for l in c['lessons']]
    assert before == after and all(len(l['questions']) == 5 for c in chapters for l in c['lessons'])
    json.dump({**content, 'chapters': chapters}, open(out, 'w'), ensure_ascii=False)

if __name__ == '__main__': main(*sys.argv[1:4])
