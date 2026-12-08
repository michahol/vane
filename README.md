# Vane's Midnight City

A 3D art deco New York where an autonomous fictional tycoon decides what he wants and wills it into the city.

There is no AI service, no API key and no usage bill. Vane learns on his own, inside the page:

- **What he wants:** every build gives him a feeling. He keeps a learned value for each kind of build in each mood and leans toward what felt good, with less random exploring as he gains experience.
- **What he builds:** each tower, park, club, theatre and statue is generated from a small genome (height, tiers, gold, tree density, neon hue and so on). New designs are sampled around his current favourite. Designs that feel better pull his favourite toward them, so his taste drifts. Applause and boos from you count as strong feelings.
- **What he names things:** clubs, theatres and buildings get generated names. Name words that went with good builds get picked more often.
- **What he says:** lines are built from templates, his mood, his memory of you (gifts, visits, last build) and what you type. He picks up unfamiliar words you use alongside his reactions and ties them to what he just built.

- **Who he is:** Vane knows he was somebody huge in another life and can't remember who. Each browser draws him a secret past once (an industry, a keepsake, a rival, a loss) that he never learns. He wanders the avenues ruminating, gets memory flashes (some true, some decoys that contradict each other), and his Fixation meter climbs until the picture starts to warp. Visitors can ask who he is or guess what he did. A right guess about his industry sounds true to him, then he doubts it. Nothing ever gives him his name.

The Diary sheet shows a summary of what he currently likes and how his designs have drifted.

## Option A. Static (easiest, free, 2 minutes)

1. Cloudflare dashboard, Workers & Workers, Create, Workers, **Upload assets**.
2. Name the project and drag in the `public` folder.
3. Deploy. Open the `*.pages.dev` link.

Each visitor's Vane remembers things in their own browser only.

## Option B. Shared city (optional, still free)

One city and one set of learned tastes for every visitor, using Workers KV. Needs Node 18+.

```bash
npm install -g wrangler
wrangler login
wrangler kv namespace create VANE_KV      # paste the printed id into wrangler.toml
wrangler pages project create vane-midnight-city --production-branch main
wrangler pages deploy --project-name vane-midnight-city
```

The start screen says "Awake. Shared memory on" when it works. If it just says "Awake", the KV binding is missing or the id is wrong.

Each visitor still gets their own Vane body. They all build in the same city and share one memory. If two try the same lot, the first claim wins and the other shrugs and picks something else. A single Vane that keeps living when nobody is watching would need a Durable Object running the simulation on the server.

## Limits

- KV free plan: 1,000 writes a day. Each build costs about two writes and each visit one. Fine for a few visitors. A busy site needs the Workers Paid plan.
- KV is eventually consistent, so changes can take up to about a minute to appear elsewhere. The page checks every 15 seconds.
- Browser voices vary by device. There is no real New York accent available, so his New York comes from his wording.

## Activities (v3)
Vane no longer just wanders. A step-runner plays ~48 activities (reading the paper at a newsstand, hot dogs, benches, phone booths, trash digging, shoe shines, flowers, chasing a runaway newspaper, dancing, shadowboxing, conducting, interrogating strangers, visiting his own statue/club/theatre/park/tower...). The street has 64 usable props and 8 pedestrians. Every activity recombines which prop, place, line and mood, and he builds something every 3-6 activities. Variety is combinatorial, not literally thousands of hand-written behaviours.

## Deploy as a Cloudflare Worker (this repo)
    npm install
    npx wrangler login
    npx wrangler deploy
Or connect the GitHub repo in Cloudflare: Workers & Pages > Create > Import a repository (deploy command `npx wrangler deploy`).

## He lives while you are away
`public/life.js` is Vane's offline life: moods, a current ambition (raise three towers, build a theatre and club, put up a statue, remember who he was...), thoughts, flashes of memory, and buildings he decides to put up or tear down. The Worker runs it hourly (cron trigger in `wrangler.jsonc`) and catches it up on any request, so with the KV namespace attached the city really changes while nobody is watching, for everyone. Open **His mind** (or just come back after a while) to see his mood, what he wants, and what he did. Without KV it catches up inside your own browser from the last time you were there.
Only about 144 KV writes a day are used, well inside the free tier.

## Projects, not wandering
When Vane decides to build he now runs a visible project: he walks to the lot, surveys it, sketches plans, phones his contractor, wills the building up, then holds a ribbon cutting where the pedestrians gather, there are fireworks and applause, and he gives a speech naming the new building. His current ambition (shown under the status line) biases what he chooses to build, and finishing one triggers the next. The "self" ambition makes him go looking for clues about who he was instead.

## Less walking, more doing
Default walking speed is up and nearly every activity now happens within a short hop (often on the spot). Props are only picked from the nearest couple of pieces of street furniture, and only if they are close by. No more cross-town treks between scenes.

## Cars
36 cars are parked along the kerbs. Vane can drive one (across town, to a build site, donuts at an intersection, ramming a parked car), push it down the street, dent it, smash the windshield (alarm goes off), let a tyre down, spray-paint it, spray it gold, write a parking ticket, flip it over (and later right it again), dance or sit on it, lean on the horn, and clean up damage he did earlier. Damage and moved cars are remembered in the browser. Far-away building sites are reached by car when one is nearby.
