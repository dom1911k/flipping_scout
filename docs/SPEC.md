# Build prompt: my home gym, food and weight app

Working title: **Rack**. Android only, for me alone, on a Pixel 9.

**Start here, Claude Code:**

1. Save this whole file as `docs/SPEC.md` in the new repo, so later sessions can read it.
2. Read it fully. Look at `github.com/dom1911k/Travel-quest-log` (my last app, same stack) and reuse what section 12 lists.
3. Tell me in under 15 lines how you'll approach Stage 0, plus any question that really blocks you. If nothing blocks you, start.
4. Build **Stage 0 only** (section 13), including the mock-ups. Then stop, give me a test checklist for my phone, and wait for my OK on the look.
5. In later sessions, read sections 1, 10 and 15 plus the ones the current stage needs.

I don't read code. Explain results and problems in plain English.

---

## 1. What this app is for

I train at home in a squat cage with a barbell, dumbbells and resistance bands. I was stronger than I am now, and I know what it felt like when training and eating were going well. I want to get back there and then past it, without getting hurt.

The app has four jobs:

1. **Train:** tell me exactly what to do today, based on what I can do now, not what I could do once.
2. **Eat:** make sure I eat enough, at regular times, with enough protein. Too little counts as a miss just as much as too much.
3. **Steer:** adapt everything to the phase I'm in. Right now that's getting back into it, then losing a little fat while keeping muscle. Later it will be something else.
4. **Look back:** connect me to my earlier successes and show how close I am to them.

**It is working if**, after 8 weeks: I trained about 4 times in most weeks, I know roughly what I eat without it feeling like a job, my weight trend moves the way the phase says, my main lifts are holding or climbing, and nothing hurts.

### Principles (these win over any feature below)

- **One obvious next thing.** Opening the app shows what to do now, not a dashboard.
- **Fast beats precise.** A set that went as planned and a usual meal each take one tap. Section 10.3 has the limits for everything else.
- **Rules, not magic.** Every suggestion comes from a fixed rule and can show its reason in one sentence ("All sets hit 8 reps with 2 in reserve, so +2.5 kg"). AI may help me **enter food** (6.6). It never sets targets, training or the weekly suggestion.
- **I decide.** The app proposes, I accept, change or skip. It never blocks me.
- **The app makes big changes once a week only.** It proposes new calorie targets, phase settings or programme changes in the weekly review (section 8), never in between. Swapping an exercise, pain, equipment and corrections are possible any time. If I change a target by hand mid-week, it works, starts the next morning, and is noted in the change log. One sentence reminds me the review is on Sunday.
- **Ask late, ask little.** Never ask for something before it's needed, and never ask for something the app can work out.
- **No streaks, points, levels, badges, percent-complete days, or guilt.** A missed day just looks empty. Never red for food or weight.
- **Missing data is "unknown", never zero.** A day I didn't log must not look like a day I didn't eat.

---

## 2. Phases: the thing everything hangs on

Exactly one phase is active at a time. It sets the calorie and protein targets, the expected weight trend, how training progresses, and how much I have to track.

| Phase | For | Calories vs. maintenance | Expected weight trend per week | Training emphasis | Default length |
|---|---|---|---|---|---|
| **Re-entry** | Coming back after a break | Maintenance | Roughly flat, not judged | Find current strength, build up slowly | 3 weeks |
| **Cut** | Lose fat, keep muscle | Below, max 20% | −0.25 to −0.75% of bodyweight, aim −0.5% | Keep the weights heavy, hold or gain strength | 6–10 weeks |
| **Maintain** | Hold, consolidate | Maintenance | Within ±0.25% | Normal progression | Open |
| **Build** | Gain muscle | +5 to +10% | +0.1 to +0.25% | More sets, push progression | 8–16 weeks |
| **Peak** | Go for a lift record | Maintenance or slightly above | Flat or slightly up | Fewer reps, heavier, fewer extras | 4–6 weeks |

**Pause** isn't a phase. It puts the current phase on hold for a vacation or illness (6.7).

- A phase has: type, start date, planned length, targets, linked goals, and a one-line "why I'm doing this" that I write myself.
- **Tracking depth per phase:** *Full* (calories, protein, carbs, fat), *Light* (meals eaten and protein only), *Off* (weigh-ins only). Cut, Build and Re-entry default to Full, Maintain to Light. I can change it per phase.
- With Light or Off there are no calorie averages, so the learned maintenance (section 7) stays frozen. If the weight trend then leaves its band for 3 weeks, the review suggests 2 weeks of Full tracking instead of guessing a new target.
- **Changing phase** shows a before/after of what changes (calories, protein, sets, rep ranges) and asks once. Nothing is lost; old phases stay in a timeline.
- **At the planned end** the app asks: extend, move on, or take 2 weeks at maintenance first. It suggests a maintenance break after 10 weeks of cutting.
- **Suggested first plan:** Re-entry 3 weeks → Cut 8 weeks → Maintain 2 weeks → I choose. Show this as a proposal I can edit.

## 3. Goals

I want several goals at once, and different ones per phase. **Every phase comes with sensible goals already set**, so I never start from an empty form. Example for a Cut: main goal weight trend (Push), bench (Hold), 4 sessions a week (Push).

- **Types:** reach a lift (weight × reps, or estimated 1-rep max), bodyweight trend in a range, sessions per week, protein average, meals at regular times, waist measurement, and a custom number.
- **Role:** each active goal is **Push** (I'm working to improve it) or **Hold** (it just mustn't get worse). Maximum **one main Push goal and two others** at a time. Everything else is **Parked**, visible but quiet.
- **Conflict check** when I activate a goal, in plain words, and I can overrule it. Examples: an all-time bench record as a Push goal during a Cut → suggest Hold now, Push in Peak. Faster weight loss than 0.75% a week → explain it costs muscle and strength. Build and Cut goals together → ask which comes first.
- **Progress** shows where I started, where I am, and a range for when I might get there ("between late March and early May"), never a single promised date. No estimate until there are 4 weeks of data.
- **When a goal is reached:** one calm card with three choices: hold it, set the next one, or park it.

---

## 4. First start

**I must be able to do my first workout within 3 minutes of opening the app.** A long questionnaire would kill it on day one.

First screen: *Start fresh* or *Restore from a backup*.

**Quick start (the only things asked up front, one per screen, back always works):**
1. **Me:** height, birth year, sex (the calorie formula needs it), current weight, how active I am outside training.
2. **My gym:** cage with safety bars yes/no, pull-up bar yes/no, bench none/flat/adjustable, barbell weight, number of **pairs** of each plate, dumbbells (fixed pairs, or adjustable with min, max and step), bands with name and light/medium/heavy. Preset my gym: a 12.5 kg bar and one pair each of 15, 10, 5, 2.5 and 1.25 kg plates, so I only correct what's different, and let me finish the details later.
3. **Training:** when I last trained regularly (under 4 weeks, 4–8 weeks, 2–6 months, longer), which days and roughly what time I'd like to train, usual session length.
4. **Does anything hurt right now, or is there an old injury to respect?** Body area and what triggers it. "No" is one tap.

**Asked later, when it's needed:**
- **Exercise preferences:** show the exercises of my first week only, with *Like it*, *Fine*, *Don't want to*, *Can't right now*. Everything is "Fine" until I say otherwise. New exercises get the same question the first time they come up. Only "Like it" and "Fine" are ever suggested.
- **My usual breakfast:** the first time I open Eat, or the first morning.
- **Meal times:** suggested from my first days of logging, or set by hand.
- **My best times:** a card after the first workout: "Want to add your old records?"
- **Permissions:** each at the moment it's needed, with one sentence why. Notifications are asked when I start my first rest timer.

A **second equipment profile** ("Travel: bands only") can be added any time.

---

## 5. Training

### 5.1 Week structure

- Target: **4 sessions a week**. Default programme is Upper A, Lower A, Upper B, Lower B. Also ship 3× full body, for weeks or months when 4 isn't realistic.
- **It's a queue, not a calendar.** The next session is always the next one in line. If I miss Tuesday, I do that session on Wednesday. Nothing is ever "missed" or overdue.
- **My preferred days are a soft plan.** They let Today say "Planned for this evening" or "Rest day. Next: Lower A, probably tomorrow". Moving a session is one tap. One optional reminder before my usual time.
- If I trained the same muscles yesterday, suggest a rest day or a Short session that avoids them. I can ignore it.
- The week shows 4 dots that fill up, and more if I do more. They reset on Monday without comment.
- **Every session comes in three sizes:** *Full* (50–60 min), *Short* (25–30 min: main lift plus one pair of exercises), *Minimum* (10–15 min: one main lift, or bands only). All three fill a dot. History shows honestly which size it was. I can switch size before or during a session, and the app keeps the most important work. The queue moves on after any size.
- **Free session:** pick exercises myself. Also fills a dot.

### 5.2 Programme slots

A programme is made of **slots by movement**, not fixed exercises. The app fills each slot with the best exercise I can and want to do. Swapping offers only sensible alternatives for that slot, either for today or for good.

| Session | Main lift | Then | Then |
|---|---|---|---|
| **Upper A** | Horizontal push, heavy (bench press) | Horizontal pull | Light vertical push, vertical pull, rear shoulder + triceps |
| **Lower A** | Squat, heavy | Light hip hinge (Romanian deadlift) | Single-leg, core |
| **Upper B** | Vertical push, heavy (overhead press) | Vertical pull | Lighter bench variation, row, biceps + rear shoulder |
| **Lower B** | Hip hinge, heavy (deadlift) | Light squat variation | Single-leg or hip thrust, core or carry |

The bench pattern comes up twice a week because getting my bench back matters to me. Accessories are paired as supersets to save time. **Think like someone in a small home gym:** never pair two exercises that need the cage or the barbell set up differently, and order exercises so I change plates and set-up as little as possible.

**Exercise library:** ship 50–60 exercises that need only a barbell, dumbbells, bands, a bench, a pull-up bar or bodyweight. Each has: movement pattern, equipment, main and secondary muscles, default rep range, load type, smallest step, 2–3 short technique cues, swap group, and which joints it loads most. I can add my own. No images or videos needed; a "search for a video" link is enough.

**My set-up note per exercise** ("pins at hole 7, bench on 3, narrow grip"), always visible when that exercise comes up.

### 5.3 Finding my starting weights

- My old records are **never** used as today's weights. They only give a cautious first guess.
- First guess for a set of 8, as a share of my old best estimated 1-rep max: 65% if I last trained under 4 weeks ago, 60% at 4–8 weeks, 50% beyond that. Without a record: start with the empty bar or lightest dumbbell.
- In week 1 each main lift gets a **calibration**: build up in small steps, stop at about 8 reps with 3–4 left in reserve. The app works out my current level from that.
- Estimated 1-rep max = weight × (1 + (reps + reps in reserve) / 30). Only use sets where reps + reserve is 12 or less. My "current level" for a lift is the average of the best set from the last 3 times I did it.

### 5.4 Progression

Progress depends on how many more reps I could have done ("in reserve"). In the app this is a plain question: **"How many more could you have done?"** with chips 0, 1, 2, 3, 4, 5+. **Ask it only after the last set of an exercise, the main heavy set, and calibration sets.** For all other sets it's optional.

| Phase | Main lifts | Accessories | Target reserve |
|---|---|---|---|
| Re-entry week 1 | 2 × 8–10 | 2 × 10–15 | 4 |
| Re-entry week 2 | 3 × 8–10 | 2 × 10–15 | 3 |
| Re-entry week 3 | 3 × 6–8 | 3 × 8–15 | 2–3 |
| Cut / Maintain | 1 top set of 4–6, then 2 sets of 6–8 at −10% | 2–3 × 8–15 | 1–3 |
| Build | 1 top set of 5–8, then 3 sets at −10% | 3 × 8–15 | 1–2 |
| Peak | 1 top set of 2–5, then 2–3 sets at −10% | 2 × 8–12 | 1–2 |

Rules, checked per exercise after every session:

1. **All sets reach the top of the range, and the last one with the target reserve or more** → next time, add the smallest step my plates or dumbbells allow. Lower-body barbell lifts may take two steps.
2. **Inside the range** → same weight, try for one more rep somewhere.
3. **Below the range once** → repeat the same weight. **Twice in a row** → take 10% off and build back up.
4. **Last set logged as 5+ in reserve** → the jump may be bigger, up to 10%.
5. If the next plate step is too big (light dumbbells), widen the rep range first.
6. **During Re-entry:** no set with fewer than 2 in reserve. Rule 4 still applies, because the first guess may be too low.
7. **During a Cut:** don't lower the weights because I'm cutting. If performance drops, cut accessory sets first, not the main lift.
8. Band exercises progress by reps, then by the next band. Assisted pull-ups progress by lighter assistance.
9. **Main lifts with one heavy set and lighter sets:** only the heavy set decides about progress. The lighter sets follow at −10%. If they fall below their range twice, make them 5% lighter.
10. **The same exercise in two roles is tracked separately.** Heavy bench on Upper A and lighter bench on Upper B each have their own weight and progress.
11. **When the rep range changes** (new week of Re-entry, new phase), calculate the new weight from my current level for the middle of the new range at the target reserve, round down to a loadable weight, and go at most 5% above the heaviest set of the last 2 weeks.
12. **Fewer plate changes** (added 16 December 2026): whenever a weight is worked out rather than earned (warm-ups, lighter sets, taking 10% or 5% off, a new rep range, a lighter week), pick from the loadable weights within 2.5 kg of it the one that needs the fewest plates moved from the set before, counting plates taken off and put on one side. On a tie, the closer weight, then the lighter one. Never for the heavy set's progress in rule 1, and never above the cap in rule 11.

**Lighter week:** offer one (half the sets, about 10% less weight) after 6 weeks of steady training, or earlier if two main lifts drop twice and I've been feeling run down. Offered, never forced.

**After a gap**, counted per main lift since I last did it with real weights. Band sessions on vacation don't count as having benched:

| Gap | What happens |
|---|---|
| 7–13 days | Same weights as last time |
| 14–27 days | −10% weight, one set fewer, for one week |
| 28+ days | Offer Re-entry (1–3 weeks depending on the gap), start at −20% |

The message is always neutral: "Last session was 16 days ago. Starting a bit lighter this week."

### 5.5 Going for a record

- Any set can be a record, and the app notices by itself: all-time bests, and **bests since my return**.
- A planned record attempt is only suggested when **all** of these are true: at least 6 weeks of regular training, the lift has held or gained over the last 3 sessions, the estimate is at 97% or more of the target, no pain in that movement in the last 2 weeks, and readiness today isn't low.
- I train alone. Attempts are sets of 2–5 reps, not true 1-rep maxes. If my cage has no safety bars, don't suggest barbell bench or squat sets below 2 in reserve at all, and say why.

### 5.6 Not getting hurt

- **Before each session, one row on the start screen:** sleep, energy, soreness, all preset to "ok", plus "Something hurts". On a normal day I tap nothing and just start. If two of three are low, offer the Short version or one set fewer. I can ignore it.
- **Warm-up:** 3–5 minutes of bands and movement for today's lifts, then automatic warm-up sets (empty bar, then about 40%, 60% and 80%) rounded to weights I can load.
- **Safety check** on the first warm-up set of bench and squat: a clear line "Safety bars set to the right height?" together with my set-up note. Part of the screen, not a pop-up.
- **Pain button** on every exercise: area, 0–10, sharp or dull.
  - 0–2: note it, carry on.
  - 3–5: stop this exercise, offer an alternative that loads the joint less, and don't progress that movement next time.
  - 6+, or sharp, or with numbness or tingling: end that movement for today and suggest getting it checked before loading it again.
  - Chest pain, fainting or unusual breathlessness: stop training and get medical help now.
  - The same area 3 times in 3 weeks: suggest a doctor or physio, and keep offering substitutes.
- The app never diagnoses and never tells me to push through pain.

### 5.7 The workout screen (the most used screen, so make it the best one)

- One exercise at a time, big numbers, usable with one sweaty thumb. The main button is always at the bottom. The screen stays on.
- Each set is pre-filled. **One big tap = done as planned.** Weight and reps adjust with large − and + buttons that only step to loadable weights; holding them down goes faster, tapping the number lets me type.
- Say clearly what a weight means: "60 kg with bar" or "14 kg in each hand".
- Under each set, small: what I did last time. At the top: one line on why today's weight is what it is.
- **Plate helper** shows the change, not just the total: "Add 2.5 kg on each side".
- **Supersets** switch between the two exercises by themselves and rest after the pair.
- **Rest timer** starts by itself: 2–3 min for main lifts, 60–90 s for accessories. While it runs I see the next set. It must work with the **screen off** and the app in the background: vibration and sound at the end, with +30 s and skip in the notification. The sound must not stop my music, only lower it for a moment.
- Warm-up sets can be ticked off one by one or all at once.
- Add a set, skip, swap, reorder and leave a note. Undo always works.
- A progress line shows how far I am and roughly how many minutes are left, learned from my real pace.
- **"Finish here" is always possible.** What I did is saved and counts. No "Are you sure you want to give up?"
- Every set is saved the moment it's tapped. If Android kills the app mid-session, I reopen exactly where I was. If a session was left open for 3 hours, ask next time: *Finish it* or *Discard*.
- End screen: what went up, any records, what's next. Calm, one screen, no confetti.
- I can log or correct past sessions.

---

## 6. Food

The hard part for me is eating enough, at regular times, and keeping track without a pile of different apps. Build for that.

### 6.1 Meals at regular times

- I set 3–5 **meal anchors** with a time and a share of the day, for example breakfast 9:00, lunch 13:00, snack 16:30, dinner 19:30. The app splits calories and protein across them, and I can change the split.
- The Eat screen is built around these meals. It shows the **next meal** with a target ("Lunch: around 650 kcal, 40 g protein"), then what's left today.
- If I ate little earlier, spread the rest over the remaining meals, up to 1.5× a normal meal. Beyond that, let it go: "Today will come in a bit low. Normal breakfast tomorrow."
- If I'm about to train and haven't logged food for 4+ hours, suggest a small snack first.
- If I'm over the band, say it once, neutrally, and stop there: "Around 200 over today. Nothing to do." Never lower the next day to make up for it.
- A slot **Between meals** for snacks, drinks and alcohol, because those get forgotten.
- **Reminders:** quiet, only if that meal isn't logged 45 minutes after its time, never repeated. Suggest switching on one or two during the first week (the meals I tend to miss), otherwise off. **The notification has the answer built in:** "Ate my usual", "Skipped", "Open". The first two work without opening the app.

### 6.2 The food diary

This replaces MyFitnessPal for me, so the basics I know from there have to be here: a diary by meal, food search, barcode scan, my own foods, saved meals, recipes, favourites and recents, copying a meal or a day, quick add of plain numbers, and daily and weekly totals. Leave out its social feed, ads, and adding calories back for exercise.

**How I actually eat:** breakfast at home and almost always the same. Lunch is often packaged. Dinner is mostly home-cooked. Eating out happens about every two weeks. Optimise in that order.

**Usual meals, already filled in**
- Any meal time can have a **usual meal**, with a different one for weekends if I want. Breakfast is the main case.
- It's on Today in the morning, filled in: "Usual breakfast, 520 kcal, 32 g protein". **One tap on "Ate it" logs it.** A second button opens it for small changes ("no banana today"), without changing the saved version.
- **It only counts once I tap.** Eating enough is the hard part for me, so a skipped breakfast must never look eaten.
- Next to "Ate it" there's a small **"Skipped"**. A skipped meal is real information; an empty one isn't.
- The same mechanism works for **planning ahead**: I can fill in tonight's dinner at noon, see how the day adds up, and confirm it with one tap when I've eaten it.

**The + button** picks the meal from the time of day and never asks first. One tap changes the meal or the day. Every entry can be edited, moved, copied or deleted, always with Undo.

**Other ways to log, fastest first**
1. **My meals:** saved meals, sorted by what I usually eat at this time.
2. **Same as yesterday / last Tuesday.**
3. **Scan a pack** (main way for lunch): scan, then choose *whole pack*, *half*, or grams. It remembers my last amount for that product and offers it first. If the pack size is unknown, ask once and remember it.
4. **Search** the food database, German and English, umlauts optional, typing errors tolerated.
5. **Rough guess** (main way for restaurants): small / normal / big plate, plus protein low / medium / high. The app turns it into numbers (start with 400 / 650 / 900 kcal and 15 / 30 / 45 g, adjustable) and marks it as an estimate. This is a proper option, not a fallback.
6. **Just numbers:** calories and protein.
7. **AI helper**, if switched on (6.6).

Long-pressing the app icon offers *Scan*, *Usual breakfast* and *Start workout*. Scanning must open the camera straight away, with no screen in between.

Every entry is *exact* or *estimate* (shown with a small "~").

**Is a day complete? The app works that out, I don't have to close the day.** Breakfast, lunch and dinner are main meals by default, and I can change that. A day is *complete* when every main meal is logged or marked as skipped. Planned meals I haven't confirmed and photos I haven't estimated count as missing. If one or two are missing, ask once the next morning in a single card: "Yesterday's dinner is missing: *Add*, *Skipped*, *Don't know*". "Don't know" makes the day *partial*. A day without any entries is *not tracked*. **Only complete days count in averages and calculations.**

### 6.3 Building my own meals

I cook for two or three and eat a share, so this has to be good:

- **Scan while cooking:** scan an item, type the grams, and the camera is ready for the next one. Loose ingredients come from search or my recents. It feels like ticking off a shopping list.
- **Raw or cooked must be impossible to miss.** 100 g of dry rice and 100 g of cooked rice differ by almost three times. For rice, pasta, pulses, meat, fish and potatoes, search results show "raw/dry" or "cooked" right in the name, side by side, and the app remembers which one I use. The same goes for the AI helper.
- **Kitchen scale helper:** I can type the running total on the scale, and the app works out what I just added.
- At the end: name it, then **Save as meal**. From then on I just pick it from my meals.
- **Portions:** number of servings, **or** weight of the finished pot and grams on my plate, **or** a share ("about 40%"). It remembers my usual share.
- Anything I already logged can be turned into a saved meal, and several diary entries can be combined into one.
- Duplicate and adjust a meal, scale it up or down, swap one ingredient.
- Start with empty templates for dishes I actually cook, and let me fill in amounts: tofu stir-fry with rice, Korean beef and rice, rice-cooker salmon rice with butter, oven potatoes with salmon, whole tomato rice, kimchi tuna rice, tabbouleh.
- **Grams and millilitres only. Never cups, ounces or pounds, anywhere.**

### 6.4 Where the food data comes from

- **Offline base: Bundeslebensmittelschlüssel (BLS) 4.0** from the Max Rubner-Institut (blsdb.de), about 7,100 foods, free since December 2025. Keep only: German and English name, calories, protein, carbs, fat, fibre, sugar, saturated fat, salt. Convert it with a script into a compact file. **Check the terms on blsdb.de before committing it to a public repo.** If redistribution isn't clearly allowed, or the download needs a manual step, tell me, and let me import the file on the phone instead.
- **Barcodes: Open Food Facts API, v3.** Send the required custom User-Agent (a WebView can't set it, so use native HTTP). Their limits are 15 product lookups and 10 searches per minute, and search-as-you-type isn't allowed, so: type-ahead searches local data only, and online search is a separate button. Cache every scanned product. Credit Open Food Facts in the app and keep its data in its own table (open database licence).
- **Good search is make or break.** The official names are stiff ("Reis poliert, gekocht") and there are dozens of variants. Order results: my own foods and meals, then simple everyday foods, then the rest. Write a test list of 40 everyday words in German and English (Reis, Ei, banana, Skyr, Haferflocken, chicken breast …); the obvious food must be in the top 3 for each. Show me that list.
- Scan with Google's code scanner from Play services, so no camera permission is needed. Have its module downloaded when the app is installed, not at my first scan.
- **One scan button, not three.** It starts with the barcode. If that finds nothing, the next step is the label, then typing.
- Open Food Facts entries can be wrong. Flag impossible values (calories not matching the macros by more than 20%, over 900 kcal per 100 g) and let me correct them for myself.
- **If a barcode isn't found, or its values look wrong: scan the label.** I photograph the nutrition table, the phone reads it (on-device text recognition, offline, free), and I see calories, protein, carbs and fat per 100 g to confirm. Watch out for German labels: take the **kcal** number, not kJ, and the **per 100 g** column, not "per portion". Run the same plausibility check. Save it under that barcode, so next time the scan just works. Typing the values by hand is always possible.

### 6.5 Targets

- **Starting estimate:** Mifflin-St Jeor × activity level. Say clearly that it's a guess to be corrected by real data.
- **Calories are a band, not a number** (target ±5%). Inside the band is on target.
- **Protein:** 2.0 g per kg in a Cut, 1.8 otherwise, adjustable from 1.6 to 2.2. Use the lower of trend weight and goal weight. Protein is a minimum, so going over is fine.
- **Fat:** at least 0.7 g per kg. Carbs fill the rest. Only calories and protein are shown up front; the rest is one tap away.
- **Hard floor:** never suggest less than my estimated resting need, or more than 20% below maintenance, whatever goal I set. If a goal needs that, make it take longer.
- **Eating too little is a real alert:** 3 complete days in a row that are each more than 15% under my target, or under my resting need → a plain card: "You've been around 500 kcal under for 3 days. Adding a snack at 16:30 would fix most of it." With a button that adds the meal. (Don't use the floor itself as the trigger: in a Cut the target can sit right on it, and the alert would fire for someone eating exactly as planned.)
- **No false precision:** show calories rounded to 10, protein to 1 g, bodyweight to 0.1 kg.
- Don't add "earned" calories for workouts; training is already in the estimate.

### 6.6 AI helper for food (optional, off until I add a key)

Uses the Claude API with **my own API key**. The whole app must work without it; with no key, its buttons don't appear.

**What it does**
- **Describe it:** I type or dictate "200 g cooked rice, 150 g salmon, 10 g butter, some cucumber" and get a finished list. Cheapest and most accurate, because I give the amounts. Also the quickest way to build a new saved meal.
- **Photo of a meal:** for restaurants and travel. It returns the foods it sees with estimated grams.
- **Foreign or unreadable labels:** when on-device reading fails, for example on a Japanese pack.

**How it must behave**
- The AI only says **what** is there and **how many grams**. Calories and protein then come from my own foods or the BLS. Only if nothing fits, use the AI's own number and mark it.
- Always show an editable list before saving, never save by itself. Everything from a photo is marked *estimate*.
- **Portion size is the weak spot of photo estimates, and big portions tend to come out too low.** So show the grams large with − and +, and offer two optional hints before sending: "total weight on the plate" and a short note ("cooked in a lot of oil").
- Send the names of my saved meals along, so it can answer "This looks like your Korean beef" and use that instead.
- Ask for a fixed, structured answer. If it's invalid or takes over 20 seconds, fall back to the rough guess without drama. Show that something is happening while I wait, and let me put the phone away: the result waits for me.
- **Photo first, details later.** In a restaurant I take the photo and put the phone away. It sits in the diary as "Dinner, to fill in" until I estimate it, by AI or by rough guess. Also works without internet and without a key.

**Keeping it cheap and safe**
- Shrink photos to 1120 px on the long side before sending. One request per meal, no chat history, capped answer length.
- Model selectable in settings: `claude-sonnet-5-5` (default) or `claude-haiku-5-5` (about 20 times cheaper). Include a **comparison test**: I photograph 10 meals I've weighed, both models estimate them, and the app shows which was closer. If Haiku is as good, I switch.
- Settings show this month's requests and estimated cost, with my own monthly limit (default $2). When it's reached, the AI buttons pause until next month.
- I type the key in on the phone. Store it encrypted with the Android Keystore. **Never** in the repo, logs, error reports, backups or exports.
- Photos go to the API and are then deleted, unless I choose to keep one in my diary.

### 6.7 Pause: vacation or ill

Abroad I can't weigh or look up most things, and I don't want to spend a holiday logging. The aim is only to not lose the thread.

- **Start:** one button, "Pause", then *Vacation* (with a return date) or *Ill* (open end). The current phase is on hold and continues later with the same number of weeks left.
- **Vacation, three levels,** chosen at the start and changeable any time:
  - **Meals only (default):** one tap per meal, "Ate" or "Ate, with protein". No calories anywhere.
  - **Meals with camera:** the AI helper gives rough calories and protein, shown as a range per day. No target and no judgement.
  - **Off:** nothing at all.
- Vacation offers 10–20 minute sessions with bands or bodyweight. They fill the dots, but nothing is expected.
- **Ill:** nothing is asked or offered until I tap "I'm better". The first session back is a Short one.
- No weigh-ins, no weekly review, and no reminders unless I switch one on.
- **Coming back:** on the return date ask "Back home?" rather than switching by itself. Then one calm screen: "Welcome back. Week 4 of your Cut continues." If the gap rules in 5.4 call for Re-entry first, say so: "One or two easier weeks first, then week 4 of your Cut." Weigh-ins from the first 7 days are shown but not judged, because travel adds water. Paused days never count in averages or in the learned maintenance.

**If I simply disappear.** This will happen, so make it easy to come back:
- After 5 or more days without any entry, the first thing I see is one question: "Were you *away*, *ill*, or *just not logging*?" One tap files the gap correctly, including a vacation I forgot to switch on.
- Then one action, usually a Short session or the next meal. No backlog, no list of what I missed, no old reminders.

---

## 7. Weight and body

- **Weigh-in:** one number, in the morning, pre-filled with the last one so I only nudge it up or down by 0.1. 4 or more a week is plenty. It's the first card on Today until noon, then it disappears without comment.
- No statements about the trend before the 5th weigh-in: "Collecting, 3 of 5."
- **The trend is what counts.** Show the smoothed trend big and today's number small. Smoothing: move towards the new weight by 1 − e^(−days since last weigh-in / 10). Draw the phase's expected band behind the trend line, so I can see whether I'm inside it.
- If a single day jumps by more than 1 kg, explain once that it's mostly water and food.
- **Real maintenance calories, learned from my data**, recalculated once a week: average calories on complete days, minus the weight change per day in kg × 7700.
  - Use at most the last 28 days. The window never reaches back past day 8 of the current phase, or day 8 after a pause, because water shifts distort the first week. At least 14 days must remain.
  - Get the weight change from a **straight line fitted through the raw weigh-ins**, not from the smoothed trend. The smoothed trend still carries the water shift for weeks and would give a wrong answer.
  - At least two thirds of those days must be complete, and half must have a weigh-in. Otherwise keep the old value and say what's missing.
  - Move halfway towards the new value, by at most 150 kcal per week.
  - It's shown in Progress. It only reaches my calorie target through the weekly review.
- **Optional:** waist every 2 weeks, and front/side photos once a month. Photos stay in the app's private storage and never appear in the gallery.

---

## 8. Weekly review: the steering wheel

Once a week (Sunday by default, my choice), about 3 minutes, four short cards:

1. **Training:** sessions done, and main lifts up, holding or down.
2. **Food:** average calories and protein on complete days, how many days were complete, and how regular the meals were.
3. **Weight:** trend against the expected band.
4. **One suggestion**, or "Keep going, nothing to change". Accept, adjust or decline, with the reason shown.

The suggestion comes from the **first rule that applies**:

| # | Situation | Suggestion |
|---|---|---|
| 1 | Repeated pain in a movement | Swap or lighten that movement for 2 weeks |
| 2 | Eating too little (the alert from 6.5) | Add a specific meal or snack |
| 3 | Under 3 sessions, two weeks in a row | Make it smaller: Short sessions, or the 3-day programme. Never "try harder" |
| 4 | Too little data for this phase's tracking depth: fewer than 3 weigh-ins this week, or with Full tracking fewer than 4 complete days | Name the one thing to log more; change nothing else |
| 5 | First 2 weeks of a phase | Change nothing |
| 6 | Cut: losing faster than 0.75% a week for 2 weeks | +100 to 150 kcal |
| 7 | Cut: two or more main lifts falling for 2 weeks | Fewer accessory sets; if weight is also falling fast, +100 kcal |
| 8 | Tracking is Light or Off, and the weight trend was outside the band for 3 weeks | 2 weeks of Full tracking |
| 9 | Food logged well, and either the weight trend was outside the band for 3 weeks, or the learned maintenance puts my target off by more than 100 kcal | Move the target by up to 150 kcal in the right direction, never below the floor |
| 10 | Regular, on trend, lifts rising | Nothing to change, say so clearly |

- **Only one change per week.** During a pause there is no review. Keep a log of every suggestion, my answer and the numbers behind it.
- End with one optional sentence from me: "What helped this week?" Save it to section 9.
- A skipped review has no consequences. Offer it again the next day, then wait a week.

---

## 9. My best times

This is the part that connects me to what I've already achieved. Make it feel like opening an old training log, not a trophy cabinet.

- **Earlier records:** lift, weight × reps, rough date ("summer 2023" is fine), bodyweight then, and *exact* or *from memory*.
- **What worked then:** short notes I write about the times it went well: what my week looked like, when I trained, what and when I ate, what made it easy, what ended it. Optional photo.
- **The way back:** for each main lift, then, at my return, now. One quiet line chart with my old best as a dashed line. Also as "Bench: 82% of your best, from 71% in January".
- **Two kinds of bests:** all-time and **since my return**, so progress shows from the first weeks.
- **At the right moment:** after a week with under 2 sessions, or when I open the app after a longer gap, show **one** of my own notes from when it went well. Maximum once a week, dismissible, and no comment from the app.

---

## 10. Screens and everyday use

Four tabs at the bottom (**Today, Train, Eat, Progress**), settings behind a gear icon.

### 10.1 Today changes with the day

**Never more than 3 open cards.** Finished ones shrink to one line. The phase line ("Cut, week 3 of 8") and the week's dots are always at the top.

| When | What I see first |
|---|---|
| Morning | Weigh-in, usual breakfast ready to confirm, what today is (training or rest) |
| Midday | Lunch with its target and a scan button |
| Before training | The session with size and start button, a snack hint if I haven't eaten for 4+ hours |
| During a session | Only "Back to your workout" |
| After training | Next meal |
| Evening | Dinner and what's left today, in one sentence |
| Late evening, all logged | "That's it for today." Nothing else |
| Rest day | Meals as usual, and "Rest day. Next: Lower A, probably tomorrow" |
| Review day, from midday | The review, on top |
| After a break | The question from 6.7, then one action |

### 10.2 The other tabs

- **Train:** next session with sizes and a start button, the queue, programme, exercises, history.
- **Eat:** today by meals with usual meals filled in, one big **+** (scan, my meals, search, rough guess), the meal builder, arrows for other days.
- **Progress:** weight trend, main lifts, The way back, goals, phase timeline, measurements. Charts show the current phase by default, with 3 months, 1 year and all as options. Tapping a point shows its value.
- **Settings:** me, gyms and equipment, exercises, meal times, reminders, phase, data and backup, updates. Rarely needed things go under "More".

### 10.3 Tap budgets

Count from the moment the app is open. Test these, tell me the real number at each stage, and fix what's over.

| Action | At most |
|---|---|
| Usual breakfast | 1 tap |
| Set done as planned | 1 tap |
| Weigh-in | 3 taps |
| Saved meal | 3 taps |
| Rough guess | 4 taps |
| Scanned pack I've had before | 3 taps plus the scan |
| Start today's workout | 2 taps |

Speed on my phone: ready within 2 seconds, camera within 1 second, every tap reacts immediately.

### 10.4 Things that go wrong in self-built Android apps

- **Number fields accept comma and dot** (82,5 and 82.5) and open the number keyboard. The keyboard never covers the field or the save button.
- **Typing mistakes:** if a value is far off (40 kg heavier than yesterday, 5000 kcal for a snack, 200 reps), ask "Really?" once.
- The Android back gesture does what I expect: closes the sheet, goes one screen back, never loses input. During a workout it doesn't end the session.
- Half-finished input (a meal I'm building, a review) is still there if I switch apps.
- Works with large system font, in one hand, with the main action in the lower half of the screen.
- **Never more than 3 notifications a day in total**, none between 21:30 and 8:00, apart from the rest timer.
- Reminders still work after a restart, an app update and days without opening the app.
- Every screen has a useful empty state that says what will appear there and offers the first step. No empty charts.
- Every error message says what to do next. No technical text.
- Meaning is never carried by colour alone; use a word or an arrow as well.

### 10.5 Words

Plain words in the app, gym terms only behind a small "?":

| Say | Don't say |
|---|---|
| How many more could you have done? | RIR |
| Heavy set, lighter sets | Top set, back-off sets |
| Estimated max | e1RM |
| What you burn in a day | TDEE, maintenance |
| Lighter week | Deload |

**Tone examples:**
- Yes: "Same weight as last time. Aim for one more rep." / "Not enough logged to say anything about calories this week. That's fine."
- No: "Don't break your streak!" / "You exceeded your limit" / "Crush it!"

### 10.6 Look

**"Logbook"** (chosen on 16 December 2026 instead of the Japan Quest look, so the app has a look of its own; see `docs/mockups.html`): a printed training log. Black ink on off-white paper, white on near-black at night. Ruled lines and numbered sections instead of cards. Numbers, labels, tabs and buttons in IBM Plex Mono, text and titles in IBM Plex Sans. Square corners, no shadows, no decorative icons. One loud colour, signal orange, always as a fill with black text on it. Plates are drawn in the colours of my own plates: 15 kg yellow, 10 kg green, 5 kg red, 2.5 kg blue, 1.25 kg black (changeable in my gym). Orange marks only the one next thing on a screen; other confirmations are solid ink. Icon: a black barbell drawing on signal orange. Dark mode from the start, since I may train in the evening. Workout screen: very large numbers, high contrast, touch targets of at least 56 dp, 48 dp elsewhere. A short vibration confirms a logged set or meal. App text in English. Metric only, 24-hour clock, weeks start Monday.

---

## 11. Data

Use Dexie (IndexedDB) with versioned migrations. Suggested tables; improve them if you have a good reason:

`profile`, `equipmentProfiles`, `exercises`, `exercisePrefs`, `programmes`, `sessions`, `sets`, `readiness`, `painLogs`, `injuries`, `pastRecords`, `notesThatWorked`, `foods` (source: bls / off / mine), `meals` (saved meals and recipes), `usualMeals`, `foodLog`, `aiUsage`, `days` (complete / partial / not tracked / paused), `pauses`, `exerciseNotes`, `weighIns`, `measurements`, `photos`, `phases`, `goals`, `reviews`, `changes`.

- **Log entries store a copy of the numbers at that moment** (nutrients, targets, planned weight). Editing a recipe later must not change history.
- The day starts at **04:00** in the phone's current time zone. Store the local date with every entry, so travelling doesn't shift old days.
- **Backup:** automatic, daily, to `Documents/Rack/Backups`, last 7 kept. Full export and import as JSON, plus CSV for sets, weigh-ins and food days. Photos are only included if I switch that on. Test that import restores everything, also on a freshly installed app (Android then hides the old backup folder from the app, so use the system file picker).
- A backup that only exists on the phone is lost with the phone. A **"Send backup"** button opens the share menu (Drive, mail). Settings quietly shows "Last copy outside this phone: 34 days ago", and the weekly review mentions it once after 60 days.
- Ask Android to keep the app's storage permanently, so the system never clears it on its own.
- Answers tapped in a notification are stored natively first and taken over when the app opens, so nothing gets lost while it's closed.
- **"Copy summary for Claude" button:** the last 4 weeks as compact text (phase, goals, sessions, lifts, weight trend, food averages, reviews), so I can paste it into a chat and think it through.
- **Privacy:** the repo has to be public for the in-app updater. Never commit anything personal: no weight, records, photos, exports, API key or screenshots with my data. All of that exists only on my phone and in my backups.

---

## 12. Technical setup

Same stack as my other two apps, so you can reuse a lot: React 19, Vite, TypeScript, Tailwind 4, Capacitor 8, Dexie, lucide icons, Vitest. Kotlin only where Android needs it. App ID `io.github.dom1911k.rack` (confirmed on 16 December 2026; it can never change after the first install). Releases are signed with Rack’s own key, which I keep outside the repo.

**Reuse from `dom1911k/Travel-quest-log`** (default branch), adapted:
- `.github/workflows/ci.yml` and `android-release.yml` (signed APK as a GitHub Release, same signing key and secrets)
- `UpdaterPlugin.kt`, `src/lib/update.ts`, `Updates.tsx` (updates from inside the app)
- `Backups.kt`, `src/lib/autoBackup.ts`, `backup.ts`
- `TimerService.kt` as the base for the rest timer
- `reminder.ts` and its native part, as the base for reminders
- `ErrorBoundary`, `Sheet`, `Confirm`, `Toast`, `ui.tsx`, haptics, and the 04:00 day logic

From `dom1911k/Chessapp`: `scripts/screens.mjs`, the screenshot tool, as a base for showing me screens.

Leave out everything about app blocking, quests and the trip.

**Rules for the code:**
- All training, food and steering logic lives in pure functions without UI, in one folder (`src/engine`).
- **Every number from this document lives in one commented file, `src/engine/tuning.ts`.** I want to change a value there without touching logic.
- Works fully offline, apart from new barcode lookups, online food search, the AI helper and updates.
- No accounts, cloud or analytics. The only paid service is the optional AI helper with my own key.
- Small SVG charts of our own instead of a big chart library.

**Tests (important, because I can't check the logic by reading code):**
- Unit tests for every rule in sections 5 to 8, including edge cases: missing weigh-ins, partial days, gaps, plates that can't make the target weight, time zone changes.
- A **simulation test** that runs 16 weeks for made-up users: one consistent, one who trains twice a week, one who forgets to log, one who eats too little, one with shoulder pain, one who stops for 5 weeks, one who goes on a 2-week vacation in the middle of a Cut, and one who eats exactly on target during a Cut. It must prove that:
  - the calorie target never goes below the floor, and never changes without enough data
  - there is never more than one change per week
  - no weight goes up after a failed session or while pain is logged
  - nobody is pushed harder for having missed sessions
  - the one who eats on target never gets the "too little" alert, and the one who eats 500 kcal too little gets it within 14 days in at least 9 of 10 runs
  - for the consistent user, a starting estimate that is 300 kcal wrong ends up within 150 kcal of the truth by week 12 in at least 9 of 10 random runs, with realistic daily weight noise (about 0.6 kg) and a 1 kg water shift at each phase change
- Show me the simulation as a readable table per user, week by week, so I can judge whether it feels sensible.

---

## 13. Build order

Stop after each stage. Each one ends with: tests green, a release I can install, a checklist for my phone of at most 10 points, and a short honest list of what you're unsure about.

At every stage, also give me **screenshots of the new screens** with made-up data, light and dark, at Pixel 9 size, and go through the tap budgets. Look at them critically yourself before you show me.

**Stage 0: foundation and look.** Repo, CI, signed release, updater, database with migrations, backup and import, navigation, design basics. Plus a debug screen that proves three risky things on my real phone: the rest timer with the screen off for 3 minutes, the barcode scanner, and reading a German nutrition label with the camera. Plus **mock-ups** in one HTML file: Today (morning, evening, rest day), the workout screen (set, rest, superset), Eat, and the quick start. Stop and wait for my OK.

**Stage 1a: train.** Quick start, equipment, exercise library, programme with my preferred days, Re-entry, calibration, workout screen, rest timer, plate helper, progression, pain handling, gap handling, earlier records. If Re-entry ends before Stage 3 exists, continue with the Maintain settings.

**Stage 1b: first eating and weighing.** Meal anchors, the usual breakfast ready to confirm, "Skipped", saved meals, rough guess, just numbers, automatic day status, weigh-in with trend. No calorie targets yet. After this I start using it for real.

**Stage 2: eat.** BLS database, search, barcode, label reading, meal builder, planning ahead, app icon shortcuts, calorie and protein targets (maintenance, or a simple Cut switch until Stage 3), eating-too-little alert, reminders with buttons.

**Stage 3: steer.** All phases, pause (without camera), coming back after a gap, goals with conflict check, learned maintenance, weekly review, simulation table.

**Stage 4: AI helper.** Section 6.6 and the camera level for vacations. Start with "Describe it", then photos, then the comparison test.

**Stage 5: look back.** My best times in full, charts, phase timeline, measurements and photos, summary for Claude. Optional: read weight from Health Connect if my scale supports it. Test that on my phone before building it in.

**Then stop.** 4 weeks of use with bug fixes only. Put new ideas, yours and mine, into `docs/IDEAS.md` instead of building them, and remind me of this if I ask for features in that time. Start that file with: home screen widget, other activities such as hikes, leftovers from a cooked pot, shopping list.

## 14. Not in scope

Cloud sync, accounts, iOS, web version, smartwatch, social features, AI coaching in the app, cardio plans, supplement tracking, micronutrient tracking, streaks, achievements, and anything that needs a subscription (the optional API key is the one exception).

## 15. How to work with me

- If something here contradicts itself or is a bad idea, say so and propose a fix. Don't quietly build around it.
- If you have to simplify something, tell me what and why.
- Don't add features I didn't ask for.
- Don't claim something works on the phone if you've only tested it on the computer. Say which of the two it was.
- Keep the README short: what it is, how to install, how to release, how to restore a backup.
