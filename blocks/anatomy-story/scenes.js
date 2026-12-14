/* Known beat ids and their diagram states. Prose lives in the authored document, not here.
   Each scene has a short text equivalent of the drawing (alt),
   because the code draws the picture. */

const BASE_WIDE = ['frame', 'band:*', 'bandsub'];
const CAP = [['p:console'], ['p:routes', 'g:access', 'stop:access'], ['g:conditions', 'stop:conditions', 'p:pulse'],
  ['p:jobs', 'stop:single'], ['p:recipe', 'p:read'], ['p:store', 'p:write'], ['p:catalogs'], ['p:runview'],
  ['p:diffs'], ['p:exit', 'p:person']];
const CAPHI = { 4: ['p:jobs', 'p:recipe', 'p:read', 'band:oak'], 6: ['p:store', 'p:catalogs'] };
const QUESTIONS = { 'slow-after-deploy': 'slow', 'package-uninstall': 'uninstall', 'async-indexing': 'indexing' };
const Q6 = ['frame', 'band:*', 'bandsub', 'chip:*', 'r:pulse', 'r:console', 'r:catalogs', 'r:diffs'];
const X_ALL = ['x:*'];

// eslint-disable-next-line import/prefer-default-export
export function buildScenes(F, labelsOf) {
  const S = {};
  S.problem = {
    ch: 1,
    alt: 'One AEM author as six layers, from Content at the top to the JVM at the bottom. Four notes point at the place where each lesson hides: the persisted Sling jobs, Declarative Services, the maintenance windows and /etc/packages.',
    scene: {
      strata: 'wide', on: BASE_WIDE.concat(['lesson:*']), quiet: ['area:*'], hi: (F.lessons || []).map((l) => `area:${l.area}`),
    },
  };
  S.boundary = {
    ch: 2,
    alt: 'A cross-section of one AEM author, with the three cq-mev packages as columns on the right: cq-mev-capture, the optional console cq-mev-ui and the optional outbox cq-mev-fleet. Each recipe is a line from the capture column into the layer it reads, with a mark on each area it reads. The mark shape tells the session.',
    scene: { view: 'boundary', on: X_ALL, hi: ['x:row:*', 'x:tile:*'] },
  };
  S['never-reads'] = {
    ch: 2,
    alt: 'The same cross-section. Each recipe line now shows, struck through, what the recipe never reads.',
    scene: {
      view: 'boundary', on: X_ALL, quiet: ['x:tile:*'], never: true,
    },
  };
  S.writes = {
    ch: 2,
    alt: 'The same cross-section, with the reads quiet. Two red lines go into cq-mev’s own folders in the Oak layer: from cq-mev-capture into its sealed store, /var/cq-mev-capture/jobs, and from cq-mev-fleet into the outbox’s records, /var/cq-mev-fleet/outbox. They are the only red lines.',
    scene: {
      view: 'boundary', on: X_ALL, quiet: ['x:row:*', 'x:tile:*', 'x:outbox', 'x:strip:ui'], hi: ['x:store', 'x:outbox-store', 'x:strip:capture', 'x:strip:fleet'],
    },
  };
  S.outbound = {
    ch: 2,
    alt: 'The same cross-section. One dashed line leaves the cq-mev-fleet column: the outbox file, one a UTC day, signed and sealed to csme-workspace’s key. It passes the consent gate that cq-mev-fleet checks inside the author: the package installs disabled, a listed admin must consent, and AEM opens no connection. No other line leaves the author.',
    scene: {
      view: 'boundary', on: X_ALL, quiet: ['x:row:*', 'x:tile:*', 'x:store', 'x:strip:capture', 'x:strip:ui'], hi: ['x:outbox', 'x:strip:fleet', 'x:outbox-store'],
    },
  };

  const flow = ((F.flows || [])[0] || { steps: [] }).steps;
  flow.forEach((st, i) => {
    const on = [];
    const quiet = [];
    CAP.forEach((keys, j) => (j <= i ? on : quiet).push(...keys));
    const hi = CAPHI[i] || CAP[i] || [];
    S[`capture-${i + 1}`] = {
      ch: 3,
      group: 'capture',
      step: i + 1,
      last: !st.blocks.length,
      alt: `The capture path inside cq-mev, top to bottom: console, routes, access gate, run conditions, job service, recipe, sealed store, catalogs, run view, diffs, and a person outside. Highlighted: ${labelsOf(hi)}.`,
      scene: {
        strata: 'narrow', on: ['frame'].concat(on), quiet: ['band:*'].concat(quiet), hi,
      },
    };
  });

  S.finding = {
    ch: 4,
    alt: 'The sealed store feeds the catalogs. One finding opens beside them, with four parts: evidence and subjects, why, not proven, next check.',
    scene: {
      strata: 'narrow', on: ['frame', 'p:store'], quiet: ['band:*', 'p:console', 'p:routes', 'g:access', 'g:conditions', 'p:pulse', 'p:jobs', 'p:recipe', 'p:read'], hi: ['p:catalogs', 'finding'],
    },
  };
  S.unknown = {
    ch: 4,
    alt: 'Five rows pair what cq-mev says with what it never says: not-registered is never zero, not-readable is never empty, notChecked is never a pass, at least N is never a full count, none found is never a clean bill of health.',
    scene: {
      strata: 'narrow', on: ['frame'], quiet: ['band:*'], hi: ['unknown'],
    },
  };
  const bd = (F.blocks || []).find((b) => b.id === 'diffs') || {};
  S.compare = {
    ch: 5,
    alt: `Two sealed runs side by side, matched row by row by subject key. Five outcomes: new, gone, still, changed, not comparable. Below: the ${F.counts.diffViews} diffs that are built, and the catalogs that have no diff yet${bd.noneIssue ? ` (#${bd.noneIssue})` : ''}.`,
    scene: {
      strata: 'narrow', on: ['frame', 'cmp:*'], quiet: ['band:*'], hi: [],
    },
  };

  (F.flows || []).slice(1).forEach((fl) => {
    const prefix = QUESTIONS[fl.id];
    if (!prefix) return;
    fl.steps.forEach((st, i) => {
      const hi = [];
      st.blocks.forEach((b) => {
        const map = {
          pulse: 'r:pulse', diffs: 'r:diffs', catalogs: 'r:catalogs', 'console-ui': 'r:console',
        };
        if (map[b]) hi.push(map[b]);
        else if (b.startsWith('recipes-')) {
          const layer = b.replace('recipes-', '');
          const named = (st.text.match(/[a-z-]+@\d/g) || [])
            .filter((id) => F.recipes.some((r) => r.id === id && r.layer === layer));
          const ids = named.length ? named
            : F.recipes.filter((r) => r.layer === layer).map((r) => r.id);
          ids.forEach((id) => hi.push(`chip:${id}`));
          hi.push(`band:${layer}`);
        }
      });
      const stop = !st.blocks.length;
      if (stop) hi.push('p:person', 'q:stop');
      S[`${prefix}-${i + 1}`] = {
        ch: 6,
        group: prefix,
        step: i + 1,
        last: stop,
        alt: `The recipes, placed in their layers, with the pulse, console, catalogs and diffs on the right. ${stop ? 'cq-mev stops here. A person decides, outside cq-mev.' : `Highlighted: ${labelsOf(hi.filter((k) => !k.startsWith('band:')))}.`}`,
        scene: {
          strata: 'full', on: Q6.concat(stop ? [] : ['p:person']), quiet: stop ? ['chip:*', 'r:*'] : ['p:person'], hi,
        },
      };
    });
  });

  /* Chapter 7: what cq-mev finds. Each beat lights the recipes that raise its findings
     (facts: results). */
  (F.results || []).forEach((r) => {
    const hi = r.recipes.length ? r.recipes.map((id) => `chip:${id}`) : ['r:catalogs'];
    r.recipes.forEach((id) => {
      const recipe = F.recipes.find((x) => x.id === id);
      if (recipe && !hi.includes(`band:${recipe.layer}`)) hi.push(`band:${recipe.layer}`);
    });
    S[r.beat] = {
      ch: 7,
      alt: r.recipes.length
        ? `The recipes, placed in their layers. Highlighted: ${labelsOf(hi.filter((k) => !k.startsWith('band:')))}, `
          + `which ${r.recipes.length === 1 ? 'raises' : 'raise'} ${r.findings.join(' and ')}.`
        : 'The recipes, placed in their layers. Highlighted: the catalogs, which turn each sealed '
          + 'snapshot into findings.',
      scene: {
        strata: 'full', on: Q6, quiet: ['chip:*', 'r:*'], hi,
      },
    };
  });

  S.releases = {
    ch: 7,
    scrubber: true,
    alt: 'The recipe map by layer. The slider shows only the recipes that exist at the chosen release. The recipes that the chosen release added are highlighted.',
    scene: {
      strata: 'full', on: ['frame', 'band:*', 'bandsub', 'chip:*', 'rel'], release: true,
    },
  };
  const rp = F.recipePlacesToday || { places: [] };
  const { places } = rp;
  S.places = {
    ch: 7,
    alt: `One recipe in the middle, with lines to the ${places.length} places where it was written by hand before the recipe descriptor (#${rp.issue}): six in the Java bundle, four in the console, tests and docs.`,
    scene: {
      strata: 'narrow', on: ['frame', 'place:*'], quiet: ['band:*'], hi: ['onerecipe'],
    },
  };
  S.descriptor = {
    ch: 7,
    alt: `The ${places.length} places fold into one recipe descriptor (#${rp.issue}${rp.releasedIn ? `, released in ${rp.releasedIn}` : ''}). Five readers take it from there: Java, recipes.json, the UI test, check_repository.py and the anatomy map.`,
    scene: {
      strata: 'narrow', on: ['frame', 'reader:*'], quiet: ['band:*', 'place:*'], hi: ['descriptor'], collapse: true,
    },
  };
  const statusOf = (id) => ((F.blocks || []).find((b) => b.id === id) || {}).status || 'designed';
  S.designed = {
    ch: 7,
    alt: `The recipe map again, quiet. Pinned baselines (#188) are ${statusOf('pinned-baselines')}, scheduled captures (#189) are ${statusOf('scheduled-captures')}, and health checks (#190) are ${statusOf('health-checks')}. launches@1 (#191) is faint in the Content layer: deferred.`,
    scene: {
      strata: 'full', on: ['frame', 'band:*', 'bandsub', 'd:191'], quiet: ['chip:*', 'r:*'], hi: ['d:188', 'd:189', 'd:190'],
    },
  };

  const DIR = ['frame', 'band:*', 'dir:*'];
  S.direction = {
    ch: 8,
    alt: 'Inside the author: captures, the sealed store, and the catalogs and diffs, all built, and no model code. The outbox reads the sealed runs and writes one signed, sealed file a UTC day. Its path passes the consent gate and leaves the author through a local folder; AEM opens no connection. Outside, csme-workspace reads the file. It is drawn as an outline: a draft, not live.',
    scene: {
      strata: 'narrow', on: DIR, quiet: ['band:*', 'dir:agent', 'dir:advice', 'dir:health', 'dir:alert'], hi: ['dir:outbox', 'dir:consent', 'dir:wall', 'dir:fleet'],
    },
  };
  S.adviser = {
    ch: 8,
    alt: 'The adviser side, outside the author: csme-workspace reads the outbox files, FluffyJaws answers questions over those runs, and its advice stays apart from the sealed evidence. Inside the author no model code runs. The outside parts are outlines: drafts, not live.',
    scene: {
      strata: 'narrow', on: DIR, quiet: ['band:*', 'dir:health', 'dir:alert'], hi: ['dir:fleet', 'dir:agent', 'dir:advice', 'dir:none'],
    },
  };
  S['health-checks'] = {
    ch: 8,
    alt: 'The health checks cq-mev-live and cq-mev-evidence (#190), drawn as an outline: deferred, not built. Upstream alerting outside the author would read them. OK never means healthy.',
    scene: {
      strata: 'narrow', on: DIR, quiet: ['band:*', 'dir:fleet', 'dir:agent', 'dir:advice', 'dir:consent', 'dir:wall', 'dir:outbox'], hi: ['dir:health', 'dir:alert'],
    },
  };
  S.rules = {
    ch: 9,
    alt: 'The whole boundary again: cq-mev reads the six layers, writes only its own records in two repository folders and one configuration of its own, and its one outbound path, the outbox file, leaves only after a listed admin consents.',
    scene: { view: 'boundary', on: X_ALL, hi: ['x:store', 'x:outbox-store', 'x:outbox'] },
  };
  return S;
}
