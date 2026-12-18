document.addEventListener("DOMContentLoaded", () => {
  // ELEMENTS
  const $ = id => document.getElementById(id);
  const pages = [...document.querySelectorAll(".page")];
  const navLinks = [...document.querySelectorAll(".nav-link")];
  const overlay = $("transitionOverlay");
  const menuToggle = $("menuToggle");
  const mainNav = $("navMenu");
  const captionEl = $("transitionCaption");
  const loaderFill = $("loaderFill");
  const transitWrap = $("transitRobotWrap");
  const sideGuide = $("sideGuide");
  const guidePop = $("guidePop");
  const guideRing = $("guideRing");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // LOADING SCENE TIMING (milliseconds). Make these bigger or smaller to
  // change how long the robot waits and how fast it runs into the portal.
  const WAIT_MS = reduceMotion ? 120 : 1400;
  const DIVE_MS = reduceMotion ? 80 : 800;
  const FADE_MS = 350;

  let currentPage = "home";
  let isNavigating = false;

  // While the boot screen is showing, page animations wait for it to finish
  let bootActive = Boolean($("boot")) && !reduceMotion && !sessionStorageSeen();

  $("year").textContent = new Date().getFullYear();

  const pick = list => list[Math.floor(Math.random() * list.length)];

  // One robot design is reused three times: on the home page, as the side
  // guide on the other pages, and in the loading portal scene.
  const robotMarkup = $("guideRobot").innerHTML;
  $("sideRobot").innerHTML = robotMarkup;
  $("transitRobot").innerHTML = robotMarkup;

  // ROBOT CONTROLLER
  function createBot(el, speechEl) {
    const actionTimers = {};
    let typeTimer = null;
    let hideTimer = null;

    // Turn an action on for a while (twirl, wave, smile, cheer, dance, nod...)
    function play(action, ms = 1400) {
      const cls = "is-" + action;
      clearTimeout(actionTimers[action]);
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      if (ms > 0) actionTimers[action] = setTimeout(() => el.classList.remove(cls), ms);
    }

    // Turn an action on or off until told otherwise (waiting, walking)
    function set(action, on) {
      clearTimeout(actionTimers[action]);
      el.classList.toggle("is-" + action, on);
    }

    // Little sparkles that fly out of the robot
    function sparkle(count = 8) {
      const glyphs = ["0", "1", "</>", "{}", "01", "//"];
      for (let i = 0; i < count; i++) {
        const spark = document.createElement("span");
        spark.className = "bot-spark";
        spark.textContent = pick(glyphs);
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
        const distance = 70 + Math.random() * 60;
        spark.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
        spark.style.setProperty("--dy", `${Math.sin(angle) * distance - 20}px`);
        spark.style.setProperty("--rot", `${Math.random() * 360 - 180}deg`);
        el.appendChild(spark);
        setTimeout(() => spark.remove(), 1000);
      }
    }

    // Speak: the text is typed out while the mouth moves, then the robot smiles
    function say(message, { speed = 26, hold = 0 } = {}) {
      if (!speechEl) return;

      clearInterval(typeTimer);
      clearTimeout(hideTimer);

      const dot = document.createElement("span");
      dot.className = "speech-dot";
      const text = document.createTextNode(" ");
      speechEl.replaceChildren(dot, text);
      speechEl.classList.add("show");
      speechEl.setAttribute("aria-busy", "true");

      const finish = () => {
        text.nodeValue = " " + message;
        speechEl.setAttribute("aria-busy", "false");
        el.classList.remove("is-talking");
        if (!reduceMotion) play("smiling", 1800);
        if (hold) {
          hideTimer = setTimeout(() => speechEl.classList.remove("show"), hold);
        }
      };

      if (reduceMotion) {
        finish();
        return;
      }

      el.classList.add("is-talking");
      let i = 0;

      typeTimer = setInterval(() => {
        i++;
        text.nodeValue = " " + message.slice(0, i);
        if (i % 3 === 0 && window.robotAudio) window.robotAudio.blip();
        if (i >= message.length) {
          clearInterval(typeTimer);
          finish();
        }
      }, speed);
    }

    // Stop talking and hide the bubble
    function hush() {
      clearInterval(typeTimer);
      clearTimeout(hideTimer);
      el.classList.remove("is-talking");
      if (speechEl) speechEl.classList.remove("show");
    }

    return { el, speechEl, play, set, say, sparkle, hush };
  }

  const heroBot = createBot($("guideRobot"), $("robotSpeech"));
  const guideBot = createBot($("sideRobot"), $("guideSpeech"));
  const transitBot = createBot($("transitRobot"), $("transitSpeech"));

  // The hero speech bubble is always visible, the others fade in and out
  $("robotSpeech").classList.add("show");

  function runActs(bot, acts) {
    acts.forEach(([action, ms, delay = 0]) => {
      setTimeout(() => bot.play(action, ms), delay);
    });
  }

  // WHAT THE ROBOT DOES AND SAYS ON EACH PAGE
  const pageScenes = {
    home: {
      label: "HOME",
      line: "System online. Welcome to Eman's portfolio.",
      acts: [["booting", 1400, 0], ["twirling", 1100, 1400], ["waving", 2400, 2500]]
    },
    about: {
      label: "ABOUT",
      line: "Loading profile... Eman Zahid. CS student, builder and team lead.",
      acts: [["waving", 2600, 0]]
    },
    education: {
      label: "EDUCATION",
      line: "Academic log found. CGPA 3.99, latest semester 4.00.",
      acts: [["nodding", 1200, 0]]
    },
    skills: {
      label: "SKILLS",
      line: "Scanning toolkit... C++, Python, Linux and more detected.",
      acts: [["scanning", 2400, 0]]
    },
    projects: {
      label: "PROJECTS",
      line: "9 projects compiled. Pick one and I'll open the file.",
      acts: [["twirling", 1100, 0], ["waving", 2200, 1100]]
    },
    "project-detail": {
      label: "PROJECT",
      line: "Project file open. Take your time.",
      acts: [["pointing", 2600, 0], ["nodding", 1200, 200]]
    },
    achievements: {
      label: "ACHIEVEMENTS",
      line: "Achievements unlocked: 2 Cisco certificates and a 3.99 CGPA.",
      acts: [["cheering", 2400, 0]]
    },
    contact: {
      label: "CONTACT",
      line: "Channel open. Write a message and I'll route it.",
      acts: [["waving", 2600, 0]]
    }
  };

  // Cards boot in one after another: each gets an index for its delay.
  // Tags, chips and links also get their own order (--k) and start time (--d).
  function stagger(page) {
    page.querySelectorAll(".hud, .project-card, .timeline-item").forEach((el, n) => el.style.setProperty("--i", n));
    page.querySelectorAll(".skill-tags span, .detail-tags span, .timeline-chip, .detail-link-btn, .contact-line").forEach(chip => {
      const card = chip.closest(".hud, .project-card, .timeline-item");
      const i = card ? parseFloat(card.style.getPropertyValue("--i")) || 0 : 0;
      chip.style.setProperty("--d", (250 + i * 70) + "ms");
      chip.style.setProperty("--k", [...chip.parentElement.children].indexOf(chip));
    });
  }

  // ---------- TEXT ANIMATIONS ----------
  // 1) scramble: random characters lock into the real text one by one
  // 2) words: every word decodes out of a blur
  // 3) type: the text is typed with a blinking caret
  const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghkmnpqrstuvwxyz023456789#%&*+/";
  const randGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  const easeOut = p => 1 - Math.pow(1 - p, 2.2);

  function scrambleText(el, { delay = 0, duration = 650 } = {}) {
    if (!el || reduceMotion) return;
    cancelAnimationFrame(el._fxRaf);

    if (!el._fxNodes) {
      const found = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.nodeValue.trim()) found.push({ node, text: node.nodeValue });
      }
      el._fxNodes = found;
    }

    const nodes = el._fxNodes;
    if (!nodes.length) return;
    const total = nodes.reduce((sum, o) => sum + o.text.length, 0);
    const restore = () => nodes.forEach(o => { o.node.nodeValue = o.text; });
    const render = reveal => {
      let idx = 0;
      nodes.forEach(o => {
        let out = "";
        for (let i = 0; i < o.text.length; i++, idx++) {
          const ch = o.text[i];
          out += (/\s/.test(ch) || idx < reveal) ? ch : randGlyph();
        }
        o.node.nodeValue = out;
      });
    };

    // keep the box the same height so the cards below do not jump
    el.style.minHeight = "";
    restore();
    if (getComputedStyle(el).display !== "inline") el.style.minHeight = el.offsetHeight + "px";

    el.classList.add("fx-scrambling");
    render(0);

    const start = performance.now() + delay;
    let last = 0;
    const tick = now => {
      if (now >= start) {
        const p = Math.min((now - start) / duration, 1);
        if (p >= 1) {
          restore();
          el.classList.remove("fx-scrambling");
          el.style.minHeight = "";
          return;
        }
        if (now - last > 42) {
          last = now;
          render(Math.floor(easeOut(p) * total));
        }
      }
      el._fxRaf = requestAnimationFrame(tick);
    };
    el._fxRaf = requestAnimationFrame(tick);
  }

  function prepWords(el) {
    if (el._fxWords) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0;
    nodes.forEach(node => {
      if (!node.nodeValue.trim()) return;
      const frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement("span");
          span.className = "fx-word";
          span.style.setProperty("--w", count++);
          span.textContent = part;
          frag.appendChild(span);
        }
      });
      node.replaceWith(frag);
    });
    el._fxWords = count || 1;
    el.style.setProperty("--ws", Math.max(8, Math.min(34, Math.round(900 / el._fxWords))) + "ms");
  }

  function revealWords(el, delay = 0) {
    return;
    if (!el || reduceMotion) return;
    prepWords(el);
    el.style.setProperty("--d", delay + "ms");
    el.classList.remove("fx-play");
    void el.offsetWidth;
    el.classList.add("fx-play");
  }

  function typeText(el, { delay = 0, speed = 15 } = {}) {
    if (!el || reduceMotion) return;
    if (el._fxText === undefined) el._fxText = el.textContent;
    clearTimeout(el._fxTimer);
    cancelAnimationFrame(el._fxRaf);

    const full = el._fxText;
    el.style.minHeight = "";
    el.textContent = full;
    el.style.minHeight = el.offsetHeight + "px";

    const text = document.createTextNode("");
    const caret = document.createElement("span");
    caret.className = "type-caret";
    el.replaceChildren(text, caret);

    const start = performance.now() + delay;
    const tick = now => {
      if (now >= start) {
        const n = Math.min(full.length, Math.floor((now - start) / speed));
        text.nodeValue = full.slice(0, n);
        if (n >= full.length) {
          el._fxTimer = setTimeout(() => { el.textContent = full; el.style.minHeight = ""; }, 900);
          return;
        }
      }
      el._fxRaf = requestAnimationFrame(tick);
    };
    el._fxRaf = requestAnimationFrame(tick);
  }

  const FX_SCRAMBLE = ".page-heading h2, .eyebrow, .prompt-line, .mini-card small, .about-main h3, .contact-info h3, .timeline-card h3, .timeline-card h4, .skill-group-heading h3, .project-info h3, .fact-card strong, .fact-card small, .timeline-date, .section-tag, .project-detail-content h2, .detail-subheading";
  const FX_WORDS = ".hero-description, .about-main p, .contact-info p, .timeline-card p, .project-info p, .small-note, .project-detail-content p, .detail-list li";
  const FX_TYPED = ".page-heading p";

  // Run every text animation of a page, in order, so it feels like one boot sequence
  function runTextFx(page) {
    if (reduceMotion || !page) return;
    const order = new Map();
    page.querySelectorAll(`${FX_SCRAMBLE}, ${FX_WORDS}, ${FX_TYPED}`).forEach(el => {
      const card = el.closest(".hud, .project-card, .timeline-item");
      const base = card ? 200 + (parseFloat(card.style.getPropertyValue("--i")) || 0) * 70 : 120;
      const key = card || page;
      const k = order.get(key) || 0;
      order.set(key, k + 1);
      const delay = base + k * 100;

      if (el.matches(FX_TYPED)) typeText(el, { delay });
      else if (el.matches(FX_WORDS)) revealWords(el, delay);
      else scrambleText(el, { delay, duration: el.matches("h2") ? 900 : 600 });
    });
  }

  // Hovering a card scrambles its title again (at most once every 1.4 seconds)
  document.addEventListener("mouseover", event => {
    if (reduceMotion) return;
    const card = event.target.closest(".hud, .project-card");
    if (!card || card.contains(event.relatedTarget)) return;
    const now = performance.now();
    if (now - (card._fxHover || 0) < 1400) return;
    card._fxHover = now;
    const title = card.querySelector(".project-info h3, .skill-group-heading h3, .fact-card strong, .timeline-card h3, .about-main h3, .contact-info h3");
    if (title) scrambleText(title, { duration: 420 });
  });

  // ---------- THE NAME: decode, glitch bursts and lock-on frame ----------
  const nameEl = $("heroName");
  const nameWords = nameEl ? [...nameEl.querySelectorAll(".n-first, .n-last")] : [];
  const brandText = $("brandText");

  function decodeName({ delay = 0, duration = 1000 } = {}) {
    if (!nameEl || reduceMotion) return;
    nameEl.classList.add("pre");

    let finished = 0;
    nameWords.forEach((word, wi) => {
      const finalText = word.dataset.text;
      cancelAnimationFrame(word._raf);

      // the word keeps its real width while the letters change, so nothing around it moves
      word.style.width = "";
      word.textContent = finalText;
      word.style.width = word.getBoundingClientRect().width + "px";

      const draw = reveal => {
        const done = document.createTextNode(finalText.slice(0, reveal));
        const pending = document.createElement("span");
        pending.className = "fx-pend";
        pending.textContent = finalText.slice(reveal).replace(/./g, randGlyph);
        word.replaceChildren(done, pending);
      };
      draw(0);

      const start = performance.now() + delay + wi * 220;
      let last = 0;
      const tick = now => {
        if (now >= start) {
          const p = Math.min((now - start) / duration, 1);
          if (p >= 1) {
            word.textContent = finalText;
            word.style.width = "";
            if (++finished === nameWords.length) {
              nameEl.classList.remove("pre");
                          }
            return;
          }
          if (now - last > 45) {
            last = now;
            draw(Math.floor(easeOut(p) * finalText.length));
          }
        }
        word._raf = requestAnimationFrame(tick);
      };
      word._raf = requestAnimationFrame(tick);
    });
  }

  function glitchName() {
    return;
    if (!nameEl || reduceMotion) return;
    nameEl.classList.remove("glitching");
    void nameEl.offsetWidth;
    nameEl.classList.add("glitching");
    setTimeout(() => nameEl.classList.remove("glitching"), 480);
  }

  if (nameEl && !reduceMotion) {
    // a glitch burst every few seconds, only while the home page is open
    setInterval(() => {
      if (currentPage === "home" && !bootActive && !isNavigating && !nameEl.classList.contains("pre")) glitchName();
    }, 5200);
    nameEl.addEventListener("mouseenter", () => {
      if (nameEl.classList.contains("pre")) return;
      glitchName();
      decodeName({ duration: 650 });
    });
  }

  if (brandText && !reduceMotion) {
    brandText.parentElement.addEventListener("mouseenter", () => scrambleText(brandText, { duration: 450 }));
  }

  // The first screen of a page: runs once the boot screen is gone
  function playPageIntro(pageId) {
    runTextFx($(pageId));
    if (pageId === "home") decodeName({ delay: 250 });
  }

  // Numbers count up on the home page
  function countUp() {
    document.querySelectorAll("[data-count]").forEach(el => {
      const target = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || "0", 10);
      if (reduceMotion) { el.textContent = target.toFixed(decimals); return; }
      const t0 = performance.now();
      const run = now => {
        const p = Math.min((now - t0) / 1300, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals);
        if (p < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    });
  }

  // UPDATE ACTIVE NAVIGATION
  function updateNavigation(pageId) {
    navLinks.forEach(link => {
      const linkPage = link.dataset.page;
      const activePage = pageId === "project-detail" ? "projects" : pageId;
      link.classList.toggle("active", linkPage === activePage);
    });
  }

  // SHOW PAGE
  function showPage(pageId) {
    const targetPage = $(pageId);

    if (!targetPage || !targetPage.classList.contains("page")) {
      return false;
    }

    pages.forEach(page => page.classList.remove("active"));
    targetPage.classList.add("active");

    currentPage = pageId;
    updateNavigation(pageId);

    // The side guide only lives on the pages after home
    if (pageId === "home") {
      sideGuide.classList.remove("visible");
      sideGuide.setAttribute("aria-hidden", "true");
      guideBot.hush();
    }

    window.scrollTo({ top: 0, behavior: "auto" });
    stagger(targetPage);
    if (pageId === "home") countUp();
    if (!bootActive) playPageIntro(pageId);

    return true;
  }

  // THE ROBOT ARRIVES ON A PAGE
  function arrive(pageId) {
    const scene = pageScenes[pageId] || pageScenes.home;

    if (pageId === "home") {
      heroBot.hush();
      runActs(heroBot, scene.acts);
      heroBot.sparkle(8);
      heroBot.say(scene.line);
      return;
    }

    heroBot.hush();
    guideBot.hush();

    sideGuide.classList.add("visible");
    sideGuide.setAttribute("aria-hidden", "false");

    // Pop out of a small portal at the side of the screen
    guidePop.classList.remove("arriving");
    guideRing.classList.remove("ring-on");
    void guidePop.offsetWidth;
    guidePop.classList.add("arriving");
    guideRing.classList.add("ring-on");
    if (window.robotAudio) window.robotAudio.pop();

    setTimeout(() => {
      if (currentPage !== pageId) return;
      guideBot.sparkle(7);
      runActs(guideBot, scene.acts);
      guideBot.say(scene.line, { hold: 7000 });
    }, reduceMotion ? 0 : 700);
  }

  // PAGE TRANSITION: the robot waits, then runs into the portal
  function navigateTo(pageId, addHistory = true) {
    if (isNavigating || pageId === currentPage) return;

    const targetPage = $(pageId);

    if (!targetPage || !targetPage.classList.contains("page")) return;

    isNavigating = true;

    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");

    const scene = pageScenes[pageId] || pageScenes.home;
    captionEl.textContent = `ACCESSING ${scene.label}…`;

    // Reset the loading scene
    transitWrap.classList.remove("dive");
    transitWrap.style.animationDuration = "";
    transitBot.el.className = "robot";
    transitBot.hush();
    overlay.classList.remove("flash");
    loaderFill.style.transition = "none";
    loaderFill.style.width = "0%";
    void loaderFill.offsetWidth;

    heroBot.hush();
    guideBot.hush();

    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");

    // 1) The robot waits while the bar fills
    transitBot.set("waiting", true);
    loaderFill.style.transition = `width ${WAIT_MS}ms linear`;
    loaderFill.style.width = "100%";

    setTimeout(() => {
      transitBot.say(pick(["Opening portal...", "Decrypting route...", "Compiling page..."]), { speed: 28 });
    }, 200);

    setTimeout(() => {
      transitBot.say("Route locked. Jumping in!", { speed: 30 });
    }, Math.round(WAIT_MS * 0.62));

    // 2) The robot smiles and runs into the portal
    setTimeout(() => {
      transitBot.hush();
      transitBot.set("waiting", false);
      transitBot.set("walking", true);
      transitBot.set("smiling", true);
      transitWrap.style.animationDuration = DIVE_MS + "ms";
      transitWrap.classList.add("dive");
      if (window.robotAudio) window.robotAudio.whoosh();
    }, WAIT_MS);

    // 3) The portal flashes and the new page is switched in
    setTimeout(() => {
      overlay.classList.add("flash");
      showPage(pageId);

      if (addHistory) {
        try {
          history.pushState({ page: pageId }, "", `#${pageId}`);
        } catch (error) {
          // Some preview windows do not allow this. The site still works.
        }
      }
    }, WAIT_MS + DIVE_MS);

    // 4) The overlay fades and the robot pops out at the side
    setTimeout(() => {
      overlay.classList.remove("show");
      overlay.setAttribute("aria-hidden", "true");
      arrive(pageId);
    }, WAIT_MS + DIVE_MS + 160);

    setTimeout(() => {
      isNavigating = false;
    }, WAIT_MS + DIVE_MS + 160 + FADE_MS);
  }

  // NAVIGATION BUTTONS
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-page]");
    if (!button) return;
    event.preventDefault();
    navigateTo(button.dataset.page);
  });

  // Escape also takes you back from a project to all projects
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && currentPage === "project-detail") navigateTo("projects");
  });

  // MOBILE MENU
  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // CLOSE MOBILE MENU WHEN CLICKING OUTSIDE
  document.addEventListener("click", event => {
    const clickedInsideMenu = mainNav.contains(event.target);
    const clickedToggle = menuToggle.contains(event.target);

    if (!clickedInsideMenu && !clickedToggle) {
      mainNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  // CLICKING THE ROBOTS
  const robotMessages = [
    "Hi! I'm the portfolio guide bot. Choose a module to run.",
    "I can open Eman's projects, skills and achievements.",
    "Tip: click any card, they respond to your cursor.",
    "Welcome to the mainframe. All systems online."
  ];

  function heroClick() {
    const action = pick(["twirling", "waving", "cheering", "dancing", "glitching", "scanning"]);
    heroBot.play(action, (action === "twirling" || action === "glitching") ? 1100 : 2200);
    heroBot.sparkle(8);
    heroBot.say(pick(robotMessages));
  }

  function guideClick() {
    const action = pick(["twirling", "waving", "cheering"]);
    guideBot.play(action, action === "twirling" ? 1100 : 2000);
    guideBot.sparkle(7);
    guideBot.say((pageScenes[currentPage] || pageScenes.home).line, { hold: 7000 });
  }

  [[heroBot, heroClick], [guideBot, guideClick]].forEach(([bot, handler]) => {
    bot.el.addEventListener("click", handler);
    bot.el.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handler();
      }
    });
  });

  // PROJECT INFORMATION
  const projectData = {
    runner: {
      link: { label: "View on GitHub", url: "https://github.com/EmanZahid88/GODODT-3D-INFINITE-RUNNER-GAME" },
      icon: "🎮",
      image: "./images/godot-runner.jpg",
      title: "3D Endless Running Game",
      category: "GAME DEVELOPMENT · GODOT ENGINE",
      description:
        "A 3D endless-running game inspired by Subway Surfers, developed with Godot Engine and GDScript. The goal was to build a fast, fun and replayable experience where the player keeps running through a colourful city, dodging obstacles and collecting coins for a higher score.",
      more:
        "Besides building gameplay, I took a leadership and coordination role in the team: dividing tasks, keeping everyone on the same plan and making sure the game came together as one complete project.",
      features: [
        "Designed and developed an interactive 3D running-game experience",
        "Implemented game mechanics and player interactions in GDScript",
        "Built gameplay features such as coins and a high-score system",
        "Led and coordinated the team through the development process"
      ],
      tools: ["Godot Engine", "GDScript", "3D Game Design", "Team Leadership"]
    },

    website: {
      link: { label: "View on GitHub", url: "https://github.com/EmanZahid88/Abaya-Fashion-Website-Frontend-Project-" },
      icon: "🌐",
      image: "./images/abaya-store.jpg",
      title: "Personal Website",
      category: "FRONTEND DEVELOPMENT · HTML & CSS",
      description:
        "One of my very first practical web development projects, created during my first semester. It was my starting point in front-end development, where I learned how a webpage is structured with HTML and brought to life with CSS.",
      more:
        "It may be a simple project, but it is where my interest in building for the web began, and it led the way to this portfolio.",
      features: [
        "Applied fundamental HTML and CSS concepts",
        "Worked on webpage structure, layout and styling",
        "Gained practical experience in front-end development"
      ],
      tools: ["HTML5", "CSS3", "Front-End Basics"]
    },

    movie: {
      icon: "🎬",
      image: "./images/animeflix.jpg",
      title: "Movie Database Website",
      category: "DATABASE MANAGEMENT SYSTEMS",
      description:
        "A movie-related website developed as a Database Management Systems project. It shows how database concepts work inside a real application: movie information is stored, organized and retrieved through a structured database instead of being hard-coded.",
      more:
        "This project helped me connect what I learned in theory, such as tables, relationships and queries, with the practical side of building a working website.",
      features: [
        "Applied database concepts in a practical application",
        "Organized and managed movie-related information",
        "Connected theoretical database knowledge with project development"
      ],
      tools: ["DBMS", "SQL", "Relational Database Design", "Web Development"]
    },

    dsa: {
      link: { label: "View on GitHub", url: "https://github.com/EmanZahid88/Sorting-Algorithm-Comparison-" },
      icon: "⌘",
      image: "./images/dsa-project.jpg",
      shot: true,
      title: "Data Structures & Algorithms Project",
      category: "C++ · DATA STRUCTURES & ALGORITHMS",
      description:
        "A programming project focused on applying Data Structures and Algorithms in C++. Instead of only learning how each structure works, I used them to solve a real problem and compare how different approaches behave.",
      more:
        "It strengthened my algorithmic thinking and showed me why choosing the right data structure can make a program faster and cleaner.",
      features: [
        "Applied problem-solving and algorithmic thinking",
        "Practiced implementing core programming concepts in C++",
        "Focused on algorithm efficiency and time complexity"
      ],
      tools: ["C++", "Data Structures", "Algorithms", "Time Complexity"]
    },

    robots: {
      link: { label: "View on GitHub", url: "https://github.com/EmanZahid88/Research-Report" },
      icon: "🤖",
      image: "./images/robots-report.jpg",
      shot: true,
      title: "Automated Robots – Research Report",
      category: "INTRODUCTION TO INFORMATION SYSTEMS",
      description:
        "A research-based report on Automated Robots for the course Introduction to Information Systems. I studied five research papers, compared their ideas and combined the findings into one structured academic report.",
      more:
        "The project built my research and technical-writing skills: reading papers critically, picking out what matters and presenting it clearly.",
      features: [
        "Explored the concept and real-world applications of automated robotics",
        "Reviewed and analyzed five research papers",
        "Combined the research findings into a structured academic report"
      ],
      tools: ["Research", "Technical Documentation", "Information Systems", "Robotics"]
    },

    stopwatch: {
      icon: "⏱",
      image: "./images/dld-stopwatch-circuit.png",
      diagram: true,
      title: "Digital Stopwatch",
      category: "DIGITAL LOGIC DESIGN",
      description:
        "A digital stopwatch designed and developed as a practical hardware-logic project for Digital Logic Design. It uses logic components working together with timing functionality to count and display time.",
      more:
        "Seeing gates, counters and timing come together in something that really runs turned textbook theory into a working project.",
      features: [
        "Applied digital logic design concepts",
        "Worked with logical components and timing functionality",
        "Translated theoretical concepts into a working project"
      ],
      tools: ["Digital Logic Design", "Logic Circuits", "Counters & Timing"]
    },

    car: {
      icon: "🚗",
      image: "./images/electric-car.jpg",
      title: "Electric Car",
      category: "PHYSICS PROJECT",
      description:
        "A practical physics project in which I took part in designing and building an electric car. We turned concepts like electrical energy, circuits and motion into a small vehicle that actually moves.",
      more:
        "Working with a real circuit, a motor and a battery pack made the physics feel real, and the team had to test, fix and improve the design together.",
      features: [
        "Applied physics concepts through a hands-on project",
        "Explored the practical use of electrical energy and motion",
        "Developed teamwork and practical problem-solving skills"
      ],
      tools: ["Physics", "Electric Circuits", "Teamwork", "Prototyping"]
    },

    network: {
      icon: "🔗",
      image: "./images/network-topology.jpg",
      shot: true,
      title: "Network Topology Project",
      category: "DATA COMMUNICATION & NETWORKS",
      description:
        "A network topology-based project for Data Communication & Networks. It looked at how devices can be arranged and connected, and how those layouts affect communication.",
      more:
        "The project gave me a clear picture of how real networks are organized, and it pairs with my Cisco certification in Data Communication & Networks.",
      features: [
        "Explored different network structures and configurations",
        "Applied fundamental computer networking concepts",
        "Developed an understanding of network organization and communication"
      ],
      tools: ["Computer Networks", "Network Topologies", "DCN"]
    },

    raylib: {
      icon: "🐇",
      image: "./images/rabbit-runner.jpg",
      title: "Rabbit Forest Runner",
      category: "C++ GAME DEVELOPMENT · RAYLIB",
      description:
        "Rabbit Forest Runner is a pixel-style running game built with C++ and Raylib. The player guides a rabbit through a forest, starting from a simple title screen and then into the run.",
      more:
        "Building it in C++ from the ground up taught me how a game loop, input and drawing fit together, and how programming logic and creative design support each other.",
      features: [
        "Applied C++ programming concepts to a complete game",
        "Explored game mechanics and interactive development",
        "Combined programming logic with creative game design"
      ],
      tools: ["C++", "Raylib", "Game Loop", "Pixel Art Style"]
    }
  };

  // CREATE PROJECT DETAIL CONTENT
  function openProject(projectId) {
    const project = projectData[projectId];

    if (!project) return;

    const detail = document.getElementById("projectDetailContent");
    detail.replaceChildren();

    const banner = document.createElement("div");
    banner.className = "detail-banner";
    if (project.image) {
      banner.classList.add("has-img");
      if (project.diagram) banner.classList.add("is-diagram");
      if (project.shot) banner.classList.add("is-shot");
      const pic = document.createElement("img");
      pic.src = project.image;
      pic.alt = project.title;
      banner.appendChild(pic);
    } else {
      banner.textContent = project.icon;
    }

    const category = document.createElement("span");
    category.className = "section-tag";
    category.textContent = project.category;

    const title = document.createElement("h2");
    title.textContent = project.title;

    const description = document.createElement("p");
    description.textContent = project.description;

    const more = document.createElement("p");
    more.textContent = project.more || "";

    const featureHeading = document.createElement("h3");
    featureHeading.className = "detail-subheading";
    featureHeading.textContent = "What I did";

    const featureList = document.createElement("ul");
    featureList.className = "detail-list";
    project.features.forEach(feature => {
      const li = document.createElement("li");
      li.textContent = feature;
      featureList.appendChild(li);
    });

    const toolsHeading = document.createElement("h3");
    toolsHeading.className = "detail-subheading";
    toolsHeading.textContent = "Technologies & skills";

    const toolTags = document.createElement("div");
    toolTags.className = "detail-tags";
    project.tools.forEach(tool => {
      const tag = document.createElement("span");
      tag.textContent = tool;
      toolTags.appendChild(tag);
    });

    detail.append(banner, category, title, description);
    if (project.more) detail.append(more);
    detail.append(featureHeading, featureList, toolsHeading, toolTags);

    if (project.link) {
      const linksHeading = document.createElement("h3");
      linksHeading.className = "detail-subheading";
      linksHeading.textContent = "Project links";

      const linkWrap = document.createElement("div");
      linkWrap.className = "detail-links";

      const anchor = document.createElement("a");
      anchor.className = "detail-link-btn";
      anchor.href = project.link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = project.link.label + " ↗";

      linkWrap.appendChild(anchor);
      detail.append(linksHeading, linkWrap);
    }

    navigateTo("project-detail");
  }

  // PROJECT CARD BUTTONS
  document.querySelectorAll("[data-project]").forEach(card => {
    card.addEventListener("click", () => {
      openProject(card.dataset.project);
    });
  });

  // CONTACT FORM
  const contactForm = document.getElementById("contactForm");

  const sendButton = document.getElementById("sendButton");

  async function sendMessage() {
    if (sendButton.disabled) return;

    const name = document.getElementById("senderName").value.trim();
    const email = document.getElementById("senderEmail").value.trim();
    const message = document.getElementById("senderMessage").value.trim();
    const status = document.getElementById("formStatus");

    if (!name || !email || !message) {
      status.textContent = "Please complete all fields before sending.";
      return;
    }

    if (!contactForm.checkValidity()) {
      status.textContent = "Please enter a valid email address.";
      return;
    }

    sendButton.disabled = true;
    status.textContent = "Sending…";

    try {
      const response = await fetch("https://formsubmit.co/ajax/zahideman888@gmail.com", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name, email, message, _subject: `Portfolio message from ${name}` })
      });
      const result = await response.json();
      if (!response.ok || String(result.success) !== "true") throw new Error(result.message);

      contactForm.reset();
      status.textContent = "Message sent. Thank you!";
    } catch (error) {
      contactForm.reset();
      status.textContent = "Not sent. Please try again or email zahideman888@gmail.com";
    } finally {
      sendButton.disabled = false;
    }
  }

  // A click handler also works in previews that block form submission
  sendButton.addEventListener("click", sendMessage);
  contactForm.addEventListener("submit", event => event.preventDefault());
  contactForm.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.tagName === "INPUT") {
      event.preventDefault();
      sendMessage();
    }
  });

  // BROWSER BACK AND FORWARD BUTTONS
  window.addEventListener("popstate", () => {
    const pageFromUrl = window.location.hash.slice(1) || "home";
    const nextPage = $(pageFromUrl) && $(pageFromUrl).classList.contains("page")
      ? pageFromUrl
      : "home";

    showPage(nextPage);
    arrive(nextPage);
  });

  // LOAD PAGE FROM URL HASH
  const initialPage = window.location.hash.slice(1);
  const startPage = initialPage && $(initialPage) && $(initialPage).classList.contains("page")
    ? initialPage
    : "home";

  showPage(startPage);
  arrive(startPage);


  // ROBOT GREETINGS AND IDLE MOVES
  const greetings = [
    "Hi! I'm your guide. Let's explore Eman's portfolio.",
    "Need help? Click a module and I'll route you there.",
    "Projects, skills and achievements are waiting.",
    "Scanning for curious visitors... found one!"
  ];

  let greetingIndex = 0;

  setInterval(() => {
    if (isNavigating) return;

    if (currentPage === "home") {
      greetingIndex = (greetingIndex + 1) % greetings.length;
      heroBot.say(greetings[greetingIndex]);
      heroBot.play(pick(["waving", "scanning", "twirling", "glitching", "smiling"]), 2000);
    } else {
      guideBot.play(pick(["waving", "smiling", "nodding", "glitching", "scanning"]), 1800);
    }
  }, 9000);

  // ---------- BOOT SCREEN ----------
  const boot = $("boot");
  const bootLog = $("bootLog");
  const bootFill = $("bootFill");
  const bootLines = [
    ["booting eman.portfolio", false],
    ["loading modules: about, skills, projects", false],
    ["mounting images ............ ", true],
    ["calibrating robot guide ..... ", true],
    ["establishing secure channel .. ", true],
    ["access granted. welcome.", false]
  ];

  function endBoot() {
    if (boot.classList.contains("done")) return;
    boot.classList.add("done");
    setTimeout(() => boot.remove(), 700);
    bootActive = false;

    // play the page entrance again, now that the boot screen is gone
    const shown = $(currentPage);
    shown.classList.remove("active");
    void shown.offsetWidth;
    shown.classList.add("active");
    playPageIntro(currentPage);
    if (brandText) scrambleText(brandText, { duration: 700 });

    if (currentPage === "home") {
      arrive("home");
      countUp();
    }
  }

  if (reduceMotion || sessionStorageSeen()) {
    boot.remove();
    if (brandText) scrambleText(brandText, { delay: 200, duration: 700 });
  } else {
    let lineIndex = 0;
    const step = () => {
      if (boot.classList.contains("done")) return;
      const [text, ok] = bootLines[lineIndex];
      bootLog.innerHTML += text + (ok ? '<span class="ok">[ OK ]</span>' : "") + "\n";
      lineIndex++;
      bootFill.style.width = Math.round((lineIndex / bootLines.length) * 100) + "%";
      if (lineIndex < bootLines.length) setTimeout(step, 330);
      else setTimeout(endBoot, 550);
    };
    step();
    $("bootSkip").addEventListener("click", endBoot);
    boot.addEventListener("click", endBoot);
    try { sessionStorage.setItem("ez-boot", "1"); } catch (error) {}
  }

  function sessionStorageSeen() {
    try { return sessionStorage.getItem("ez-boot") === "1"; } catch (error) { return false; }
  }

  // ---------- TYPED ROLES ----------
  const typedEl = $("typed");
  const roles = ["Cybersecurity enthusiast", "AI & ML explorer", "Game developer", "Team leader", "Tech explorer"];

  if (reduceMotion) {
    typedEl.textContent = roles[0];
  } else {
    let roleIndex = 0, charIndex = 0, deleting = false;
    const tickRole = () => {
      const word = roles[roleIndex];
      charIndex += deleting ? -1 : 1;
      typedEl.textContent = word.slice(0, charIndex);
      let delay = deleting ? 35 : 75;
      if (!deleting && charIndex === word.length) { deleting = true; delay = 1700; }
      else if (deleting && charIndex === 0) { deleting = false; roleIndex = (roleIndex + 1) % roles.length; delay = 400; }
      setTimeout(tickRole, delay);
    };
    setTimeout(tickRole, 900);
  }

  // ---------- CARD GLOW + TILT ----------
  if (window.matchMedia("(pointer: fine)").matches) {
    let tiltRaf = 0, tiltEv = null;
    document.addEventListener("mousemove", event => {
      tiltEv = event;
      if (tiltRaf) return;
      tiltRaf = requestAnimationFrame(() => {
        tiltRaf = 0;
        const ev = tiltEv;
        const card = ev.target.closest && ev.target.closest(".hud, .project-card");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        const y = ev.clientY - rect.top;
        card.style.setProperty("--mx", x + "px");
        card.style.setProperty("--my", y + "px");
        if (!reduceMotion && rect.width < 700) {
          const rx = ((y / rect.height) - 0.5) * -5;
          const ry = ((x / rect.width) - 0.5) * 5;
          card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
        }
      });
    });
    document.addEventListener("mouseout", event => {
      const card = event.target.closest(".hud, .project-card");
      if (card && !card.contains(event.relatedTarget)) card.style.transform = "";
    });
  }

  // ---------- ROBOT EYES FOLLOW THE CURSOR ----------
  const allRobots = [...document.querySelectorAll(".robot")];
  let eyeFrame = 0;
  window.addEventListener("mousemove", event => {
    if (eyeFrame || reduceMotion) return;
    eyeFrame = requestAnimationFrame(() => {
      eyeFrame = 0;
      allRobots.forEach(robot => {
        const rect = robot.getBoundingClientRect();
        if (!rect.width || (rect.top > innerHeight) || rect.bottom < 0) return;
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height * 0.25);
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(dist / 140, 1);
        robot.style.setProperty("--ex", (dx / dist * 5 * reach).toFixed(1) + "px");
        robot.style.setProperty("--ey", (dy / dist * 3 * reach).toFixed(1) + "px");
      });
    });
  });

  // ---------- CURSOR LIGHT, COMET TRAIL AND CLICK RIPPLE ----------
  const root = document.documentElement;
  const canvas = $("trailCanvas");
  const g = canvas.getContext("2d");
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  let tx = innerWidth * 0.6, ty = innerHeight * 0.3, lx = tx, ly = ty;
  const points = [];
  const ripples = [];
  const TRAIL_MS = 520;

  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener("resize", sizeCanvas);

  // ---------- BACKGROUND: CIRCUIT BOARD + DIGITAL RAIN ----------
  // Circuit lines with data pulses running through them, code characters
  // falling at the edges, and little system labels drifting up. The lines
  // near the cursor light up and send pulses faster.
  (() => {
    return; // circuit canvas removed for speed
    const cv = $("starCanvas");
    const c = cv.getContext("2d");
    const CELL = 46;
    const FS = 14;
    const COLW = 21;
    const RAIN = "01{}[]/|+-=*#%&0123456789ABCDEF".split("");
    const LABELS = ["0x3F99", "SYS.OK", "10110", "NET.UP", "0xA1", "CORE_01", "RX/TX", "0xFF", "01101"];
    const mouse = { x: -999, y: -999 };
    let w = 0, h = 0, dpr = 1;
    let traces = [], cols = [], labels = [], marks = [];
    let last = 0;

    const rnd = (a, b) => a + Math.random() * (b - a);
    const rndChar = () => RAIN[(Math.random() * RAIN.length) | 0];
    const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

    // one circuit line: a few straight pieces that bend by 45 or 90 degrees
    function makeTrace() {
      const cols = Math.floor(w / CELL), rows = Math.floor(h / CELL);
      let gx = 1 + Math.floor(Math.random() * (cols - 2));
      let gy = 1 + Math.floor(Math.random() * (rows - 2));
      let dir = Math.floor(Math.random() * 8);
      const pts = [{ x: gx * CELL, y: gy * CELL }];
      const pieces = 3 + Math.floor(Math.random() * 4);

      for (let k = 0; k < pieces; k++) {
        const len = 2 + Math.floor(Math.random() * 5);
        const nx = gx + DIRS[dir][0] * len, ny = gy + DIRS[dir][1] * len;
        if (nx < 0 || ny < 0 || nx > cols || ny > rows) break;
        gx = nx; gy = ny;
        pts.push({ x: gx * CELL, y: gy * CELL });
        dir = (dir + [-2, -1, 1, 2][Math.floor(Math.random() * 4)] + 8) % 8;
      }
      if (pts.length < 3) return null;

      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      const len = cum[cum.length - 1];
      const pulses = Array.from({ length: 1 + Math.floor(Math.random() * 2) }, () => ({ s: rnd(-len, len), v: rnd(55, 120) }));
      return { pts, cum, len, pulses, energy: 0 };
    }

    function pointAt(tr, d) {
      let i = 1;
      while (i < tr.cum.length - 1 && tr.cum[i] < d) i++;
      const seg = tr.cum[i] - tr.cum[i - 1] || 1;
      const t = (d - tr.cum[i - 1]) / seg;
      return { x: tr.pts[i - 1].x + (tr.pts[i].x - tr.pts[i - 1].x) * t, y: tr.pts[i - 1].y + (tr.pts[i].y - tr.pts[i - 1].y) * t };
    }

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);

      const want = Math.max(8, Math.min(26, Math.round(w * h / 70000)));
      traces = [];
      for (let i = 0; i < want * 3 && traces.length < want; i++) {
        const tr = makeTrace();
        if (tr) traces.push(tr);
      }

      // rain: many columns at the edges, few in the middle where the text is
      cols = [];
      const n = Math.ceil(w / COLW);
      for (let i = 0; i < n; i++) {
        const x = i * COLW + COLW / 2;
        const edge = Math.abs(x - w / 2) / (w / 2);
        if (Math.random() < 0.08 + 0.5 * Math.pow(edge, 1.5)) {
          cols.push({ x, y: rnd(-h, h), v: rnd(45, 125), len: 6 + Math.floor(Math.random() * 12), chars: Array.from({ length: 24 }, rndChar), off: Math.floor(Math.random() * 24) });
        }
      }

      labels = Array.from({ length: Math.max(5, Math.round(w / 220)) }, () => ({
        x: rnd(20, w - 80), y: rnd(0, h), v: rnd(8, 18), text: LABELS[(Math.random() * LABELS.length) | 0], p: rnd(0, 6.28), s: rnd(.5, 1.2)
      }));
      marks = Array.from({ length: Math.max(8, Math.round(w / 140)) }, () => ({
        x: Math.round(rnd(1, w / CELL - 1)) * CELL, y: Math.round(rnd(1, h / CELL - 1)) * CELL, p: rnd(0, 6.28), s: rnd(.6, 1.6)
      }));
    }

    let rebuildTimer;
    build();
    window.addEventListener("resize", () => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(() => { build(); if (reduceMotion) frame(performance.now()); }, 150); });
    window.addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    document.addEventListener("mouseleave", () => { mouse.x = -999; mouse.y = -999; });

    function frame(t) {
      const dt = reduceMotion ? 0 : Math.min((t - last) / 1000, 0.05);
      last = t;
      c.clearRect(0, 0, w, h);

      // --- digital rain
      c.font = `500 ${FS}px "JetBrains Mono", ui-monospace, monospace`;
      c.textAlign = "center";
      for (const col of cols) {
        col.y += col.v * dt;
        if (col.y - col.len * FS > h) { col.y = -rnd(20, h * .5); col.v = rnd(45, 125); }
        if (Math.random() < 0.04) col.chars[(Math.random() * col.chars.length) | 0] = rndChar();
        for (let k = 0; k < col.len; k++) {
          const y = col.y - k * FS;
          if (y < -FS || y > h + FS) continue;
          const ch = col.chars[(k + col.off) % col.chars.length];
          c.globalAlpha = k === 0 ? .6 : .24 * (1 - k / col.len);
          c.fillStyle = k === 0 ? "#f6dcff" : "#a98cff";
          c.fillText(ch, col.x, y);
        }
      }
      c.globalAlpha = 1;

      // --- circuit lines
      c.lineWidth = 1;
      c.lineJoin = "round";
      for (const tr of traces) {
        tr.energy = Math.max(0, tr.energy - dt * .7);
        for (const p of tr.pts) {
          const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
          if (d < 160) tr.energy = Math.max(tr.energy, 1 - d / 160);
        }
        const a = .11 + tr.energy * .42;
        c.strokeStyle = `rgba(167, 139, 250, ${a.toFixed(3)})`;
        c.beginPath();
        tr.pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.stroke();

        // solder pads at both ends
        for (const p of [tr.pts[0], tr.pts[tr.pts.length - 1]]) {
          c.strokeStyle = `rgba(201, 180, 255, ${(a + .1).toFixed(3)})`;
          c.beginPath(); c.arc(p.x, p.y, 3.5, 0, 6.283); c.stroke();
          c.fillStyle = `rgba(243, 168, 225, ${(a + .1).toFixed(3)})`;
          c.fillRect(p.x - 1, p.y - 1, 2, 2);
        }
      }

      // --- data pulses running through the lines
      c.globalCompositeOperation = "lighter";
      for (const tr of traces) {
        for (const pl of tr.pulses) {
          pl.s += pl.v * dt * (1 + tr.energy * 2.5);
          if (pl.s > tr.len + 40) pl.s = -rnd(40, 260);
          for (let k = 0; k < 11; k++) {
            const d = pl.s - k * 4.5;
            if (d < 0 || d > tr.len) continue;
            const q = pointAt(tr, d);
            const life = 1 - k / 11;
            c.fillStyle = `rgba(${k === 0 ? "255, 230, 250" : "243, 168, 225"}, ${(life * (.55 + tr.energy * .4)).toFixed(3)})`;
            c.beginPath(); c.arc(q.x, q.y, 2.3 * life + .4, 0, 6.283); c.fill();
            if (k === 0) {
              c.fillStyle = `rgba(201, 150, 255, ${(.12 + tr.energy * .15).toFixed(3)})`;
              c.beginPath(); c.arc(q.x, q.y, 9, 0, 6.283); c.fill();
            }
          }
        }
      }
      c.globalCompositeOperation = "source-over";

      // --- small plus marks on the grid, blinking
      c.strokeStyle = "rgba(201, 180, 255, .35)";
      for (const m of marks) {
        const a = .12 + .3 * (.5 + .5 * Math.sin(t / 1000 * m.s + m.p));
        c.globalAlpha = a;
        c.beginPath();
        c.moveTo(m.x - 5, m.y); c.lineTo(m.x + 5, m.y);
        c.moveTo(m.x, m.y - 5); c.lineTo(m.x, m.y + 5);
        c.stroke();
      }

      // --- system labels floating up
      c.font = `500 11px "JetBrains Mono", ui-monospace, monospace`;
      c.textAlign = "left";
      c.fillStyle = "#b9a4ff";
      for (const l of labels) {
        l.y -= l.v * dt;
        if (l.y < -20) { l.y = h + 20; l.x = rnd(20, w - 80); }
        c.globalAlpha = .08 + .16 * (.5 + .5 * Math.sin(t / 1000 * l.s + l.p));
        c.fillText(l.text, l.x, l.y);
      }
      c.globalAlpha = 1;

      if (!reduceMotion) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

});


/* ==================================
   ANIMATED ROBOT CURSOR CONTROLLER
================================== */

(() => {
  if (!window.matchMedia("(pointer: fine)").matches) return;

  const character = document.getElementById("cursorCharacter");
  const burst = document.getElementById("cursorBurst");

  if (!character || !burst) return;

  let mouseX = -100;
  let mouseY = -100;
  let currentX = -100;
  let currentY = -100;
  let animationFrame;
  let burstTimer;

  let pending = false;
  function place() {
    pending = false;
    character.style.transform = `translate3d(${mouseX - 28}px, ${mouseY - 27}px, 0)`;
  }

  window.addEventListener("mousemove", event => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    if (!pending) { pending = true; requestAnimationFrame(place); }

    character.classList.add("visible");
    document.documentElement.classList.add("robot-cursor-on");
  });

  // Hide robot when the mouse leaves the window, show it again on return
  document.addEventListener("mouseleave", () => {
    character.classList.remove("visible");
  });

  document.addEventListener("mouseenter", () => {
    character.classList.add("visible");
  });

  // Excited animation when hovering over clickable elements
  document.addEventListener("mouseover", event => {
    const target = event.target.closest(
      "button, a, input, textarea, [role='button']"
    );

    character.classList.toggle("hovering", Boolean(target));
  });

  // Tiny sparkle burst on click
  document.addEventListener("click", event => {
    burst.style.left = `${event.clientX}px`;
    burst.style.top = `${event.clientY}px`;

    burst.classList.remove("active");
    void burst.offsetWidth;
    burst.classList.add("active");

    character.classList.remove("clicking");
    void character.offsetWidth;
    character.classList.add("clicking");

    clearTimeout(burstTimer);

    burstTimer = setTimeout(() => {
      burst.classList.remove("active");
      character.classList.remove("clicking");
    }, 600);
  });
})();

/* ==================================
   CUTE CLICK SOUND (no audio file needed)
================================== */

(() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  let audioCtx = null;

  // Master volume: 0.0 (silent) to 1.0 (loud). Change this if needed.
  const VOLUME = 0.12;

  function playTone(type, startFreq, endFreq, startTime, duration, volume) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration * 0.6);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playClickSound(isClickable) {
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;

      // Soft robot "pop" + a tiny sparkle chirp
      if (isClickable) {
        playTone("triangle", 700, 1250, now, 0.15, VOLUME);
        playTone("sine", 1500, 2200, now + 0.05, 0.14, VOLUME * 0.6);
      } else {
        playTone("triangle", 500, 860, now, 0.12, VOLUME * 0.8);
      }
    } catch (error) {
      // If audio is blocked or unsupported, fail silently
    }
  }

  // Small sounds for the robot guide (they only play once the browser allows audio)
  function audioReady() {
    return audioCtx && audioCtx.state === "running";
  }

  window.robotAudio = {
    blip() {
      if (!audioReady()) return;
      try {
        const now = audioCtx.currentTime;
        const freq = 520 + Math.random() * 220;
        playTone("square", freq, freq * 1.15, now, 0.05, VOLUME * 0.3);
      } catch (error) {}
    },
    whoosh() {
      if (!audioReady()) return;
      try {
        const now = audioCtx.currentTime;
        playTone("sine", 1100, 140, now, 0.75, VOLUME * 0.9);
        playTone("triangle", 300, 80, now, 0.7, VOLUME * 0.5);
      } catch (error) {}
    },
    pop() {
      if (!audioReady()) return;
      try {
        const now = audioCtx.currentTime;
        playTone("triangle", 420, 980, now, 0.14, VOLUME);
        playTone("sine", 1200, 1800, now + 0.08, 0.12, VOLUME * 0.6);
      } catch (error) {}
    }
  };

  document.addEventListener("click", event => {
    const isClickable = Boolean(
      event.target.closest("button, a, input, textarea, [role='button']")
    );

    playClickSound(isClickable);
  });
})();
/* ==================================
   CUTE BACKGROUND MUSIC (made live with the browser, no audio file needed)
   Two styles to choose from: Pixel (8-bit adventure) and Happy (ukulele).
================================== */

(() => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const dock = document.getElementById("musicDock");
  const button = document.getElementById("musicToggle");
  const label = document.getElementById("musicLabel");
  const styleButtons = [...document.querySelectorAll("[data-music-style]")];

  if (!dock || !button) return;

  if (!AudioCtx) {
    dock.hidden = true;
    return;
  }

  // Music volume: 0.0 (silent) to 1.0 (loud). Change this if needed.
  const MUSIC_VOLUME = 0.6;

  // The style that plays when you press the music button
  let selected = "happy";

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let active = null;

  const midi = note => 440 * Math.pow(2, (note - 69) / 12);

  function ensureContext() {
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = MUSIC_VOLUME;
      master.connect(ctx.destination);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  // A single note
  function tone(type, freq, time, length, volume, options = {}) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;

    const attack = Math.min(options.attack || 0.005, length * 0.5);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);

    let node = osc;
    if (options.lp) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = options.lp;
      osc.connect(filter);
      node = filter;
    }

    node.connect(gain);
    gain.connect(active.bus);
    osc.start(time);
    osc.stop(time + length + 0.05);
  }

  // A tiny noise tick, used as a hi-hat or shaker
  function tick(time, length, volume, highpass) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuf;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = highpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(active.bus);
    source.start(time);
    source.stop(time + length + 0.02);
  }

  // A ukulele-like strum: the strings ring one after another
  function strum(notes, time, volume, down, beat) {
    const order = down ? notes : notes.slice().reverse();
    order.forEach((note, index) => {
      const at = time + index * 0.018;
      tone("triangle", midi(note), at, beat * 0.9, volume, { lp: 2400 });
      tone("sine", midi(note), at, beat * 0.7, volume * 0.6);
    });
  }

  const styles = {
    // Bright 8-bit game tune: C - G - Am - F
    pixel: {
      bpm: 112,
      fx: null,
      playBar(barIndex, time, beat) {
        const step = beat / 2;
        const chords = [
          [48, [60, 64, 67]],
          [43, [59, 62, 67]],
          [45, [57, 60, 64]],
          [41, [57, 60, 65]]
        ];
        const chord = chords[barIndex % 4];
        const pattern = [0, 1, 2, 1, 0, 1, 2, 1];

        for (let k = 0; k < 8; k++) {
          tone("square", midi(chord[1][pattern[k]] + 12), time + k * step, step * 0.75, 0.045, { lp: 3200 });
          if (k % 2 === 1) tick(time + k * step, 0.04, 0.025, 7000);
        }

        for (let b = 0; b < 4; b++) {
          tone("square", midi(chord[0] + (b % 2 ? 12 : 0)), time + b * beat, beat * 0.6, 0.06, { lp: 900 });
        }

        tone("square", midi(chord[1][2] + 24), time, beat * 1.5, 0.03, { lp: 2500 });
      }
    },

    // Sunny ukulele strums: C - G - Am - F
    happy: {
      bpm: 100,
      fx: { time: 0.5, feedback: 0.2, mix: 0.25, lowpass: 3000 },
      playBar(barIndex, time, beat) {
        const chords = [
          [60, 64, 67, 72],
          [59, 62, 67, 71],
          [57, 60, 64, 69],
          [57, 60, 65, 69]
        ];
        const roots = [48, 43, 45, 41];
        const chord = chords[barIndex % 4];

        [[0, true], [1, true], [1.5, false], [2.5, false], [3, true], [3.5, false]].forEach(([at, down]) => {
          strum(chord, time + at * beat, 0.05, down, beat);
        });

        tone("sine", midi(roots[barIndex % 4]), time, beat * 0.8, 0.12);
        tone("sine", midi(roots[barIndex % 4]), time + beat * 2, beat * 0.8, 0.1);

        for (let k = 0; k < 8; k++) {
          tick(time + k * (beat / 2), 0.05, 0.018, 6000);
        }
      }
    }
  };

  function updateButtons() {
    const playing = Boolean(active);

    button.classList.toggle("on", playing);
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? "Turn background music off" : "Turn background music on");
    label.textContent = playing ? "Music on" : "Music off";

    styleButtons.forEach(styleButton => {
      styleButton.setAttribute("aria-pressed", String(styleButton.dataset.musicStyle === selected));
    });
  }

  function stop() {
    if (!active) return;

    const old = active;
    active = null;

    clearInterval(old.timer);
    old.out.gain.cancelScheduledValues(ctx.currentTime);
    old.out.gain.setValueAtTime(old.out.gain.value, ctx.currentTime);
    old.out.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    setTimeout(() => old.out.disconnect(), 700);

    updateButtons();
  }

  function start(id) {
    const style = styles[id];
    if (!style) return;

    ensureContext();
    if (active) stop();

    const beat = 60 / style.bpm;
    const bus = ctx.createGain();
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(master);
    bus.connect(out);

    // A soft echo, if this style uses one
    if (style.fx) {
      const delay = ctx.createDelay(2);
      delay.delayTime.value = style.fx.time * beat;
      const feedback = ctx.createGain();
      feedback.gain.value = style.fx.feedback;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = style.fx.lowpass;
      const wet = ctx.createGain();
      wet.gain.value = style.fx.mix;

      bus.connect(delay);
      delay.connect(filter);
      filter.connect(feedback);
      feedback.connect(delay);
      filter.connect(wet);
      wet.connect(out);
    }

    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);

    active = { id, bus, out, timer: null };

    let nextBar = ctx.currentTime + 0.15;
    let barIndex = 0;

    const schedule = () => {
      while (nextBar < ctx.currentTime + 0.8) {
        style.playBar(barIndex, nextBar, beat);
        nextBar += beat * 4;
        barIndex++;
      }
    };

    schedule();
    active.timer = setInterval(schedule, 150);
    updateButtons();
  }

  // Music button: on or off with the chosen style
  let userOff = false;
  button.addEventListener("click", () => {
    try {
      if (active) { stop(); userOff = true; }
      else { start(selected); userOff = false; unlocked = true; removeListeners(); }
    } catch (error) {
      // If audio is blocked or unsupported, fail silently
    }
  });

  // Style buttons: choose a style and play it straight away
  styleButtons.forEach(styleButton => {
    styleButton.addEventListener("click", () => {
      selected = styleButton.dataset.musicStyle;

      try {
        if (!active || active.id !== selected) start(selected);
      } catch (error) {
        // If audio is blocked or unsupported, fail silently
      }

      updateButtons();
    });
  });

  // Pause when the tab is hidden, continue when it comes back
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !active) return;

    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });

  // Music is ON by default. Browsers block sound until a real user gesture,
  // so we keep trying on every gesture (click, tap, key, scroll) until the
  // audio engine is truly running, and only then start the music.
  const GESTURES = ["pointerdown", "pointerup", "mousedown", "touchstart", "touchend", "click", "keydown", "wheel"];
  let unlocked = false;

  function removeListeners() {
    GESTURES.forEach(n => window.removeEventListener(n, onGesture, true));
  }

  function startIfRunning() {
    if (unlocked || userOff) return;
    if (ctx && ctx.state === "running") {
      unlocked = true;
      removeListeners();
      if (!active) { try { start(selected); } catch (error) {} }
    }
  }

  function onGesture(event) {
    if (unlocked || userOff) return;
    // the music buttons handle themselves
    if (event.target && event.target.closest && event.target.closest("#musicDock")) return;
    try {
      if (!ctx) {
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = MUSIC_VOLUME;
        master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const p = ctx.resume();            // must be called inside the gesture
      if (p && p.then) p.then(startIfRunning, () => {});
      startIfRunning();
    } catch (error) { /* blocked: try again on the next gesture */ }
  }

  GESTURES.forEach(n => window.addEventListener(n, onGesture, { capture: true, passive: true }));

  // If the browser already allows sound (e.g. returning visitor), start right away
  try {
    ensureContext();
    setTimeout(startIfRunning, 150);
  } catch (error) { /* wait for a gesture */ }

  updateButtons();
})();


/* ==================================
   LIGHT TECH TRAIL (cheap: 1x canvas, stops when the mouse stops)
================================== */
(() => {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9980;pointer-events:none";
  document.body.appendChild(cv);
  const g = cv.getContext("2d");
  function size() { cv.width = innerWidth; cv.height = innerHeight; }
  size();
  window.addEventListener("resize", size);
  const LIFE = 420, pts = [], nodes = [];
  let last = null, running = false;
  window.addEventListener("mousemove", e => {
    const t = performance.now();
    pts.push({ x: e.clientX, y: e.clientY, t });
    if (pts.length > 28) pts.shift();
    if (!last || Math.hypot(e.clientX - last.x, e.clientY - last.y) > 56) {
      last = { x: e.clientX, y: e.clientY, t };
      nodes.push(last);
      if (nodes.length > 8) nodes.shift();
    }
    if (!running) { running = true; requestAnimationFrame(draw); }
  }, { passive: true });
  function draw(now) {
    g.clearRect(0, 0, cv.width, cv.height);
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    while (nodes.length && now - nodes[0].t > LIFE + 200) nodes.shift();
    g.lineCap = "round";
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      const life = 1 - (now - b.t) / LIFE;
      if (life <= 0) continue;
      g.strokeStyle = `rgba(201, 150, 255, ${(life * 0.9).toFixed(2)})`;
      g.lineWidth = 1 + life * 2.5;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    g.lineWidth = 1;
    for (const n of nodes) {
      const life = 1 - (now - n.t) / (LIFE + 200);
      if (life <= 0) continue;
      const s = 2 + life * 3;
      g.strokeStyle = `rgba(243, 168, 225, ${(life * 0.9).toFixed(2)})`;
      g.strokeRect(n.x - s, n.y - s, s * 2, s * 2);
      g.beginPath(); g.moveTo(n.x + s, n.y); g.lineTo(n.x + s + 10 * life, n.y); g.lineTo(n.x + s + 10 * life, n.y - 8 * life); g.stroke();
    }
    if (pts.length || nodes.length) requestAnimationFrame(draw);
    else { running = false; g.clearRect(0, 0, cv.width, cv.height); }
  }
})();

/* ==================================
   3D NEBULA FLIGHT BACKGROUND
   Soft shaded clouds fly past in depth while the whole field slowly rolls.
================================== */
(() => {
  const cv = document.createElement("canvas");
  cv.className = "bg3d";
  cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const g = cv.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0;
  function size() {
    W = Math.max(320, Math.round(innerWidth / 2));
    H = Math.max(240, Math.round(innerHeight / 2));
    cv.width = W; cv.height = H;
  }
  size();
  window.addEventListener("resize", size);

  const PALETTE = [
    [109, 63, 216], [167, 139, 250], [180, 80, 154], [59, 63, 196], [120, 80, 210]
  ];
  const sprites = PALETTE.map(([r, gr, b], n) => {
    const S = 256, c = document.createElement("canvas");
    c.width = c.height = S;
    const x = c.getContext("2d");
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + n, d = k ? 34 + (n * 7) % 22 : 0;
      const cx = S / 2 + Math.cos(a) * d, cy = S / 2 + Math.sin(a) * d * 0.8;
      const rad = k ? 78 : 112;
      const grd = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grd.addColorStop(0, `rgba(${r},${gr},${b},.55)`);
      grd.addColorStop(0.45, `rgba(${r},${gr},${b},.2)`);
      grd.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      x.fillStyle = grd;
      x.fillRect(0, 0, S, S);
    }
    return c;
  });

  const N = 34, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clouds = Array.from({ length: N }, (_, i) => ({
    ang: rnd(0, TAU), rad: rnd(0.5, 1.25), z: (i + Math.random()) / N,
    s: rnd(0.7, 1.5), sp: sprites[i % sprites.length], rot: rnd(0, TAU)
  }));

  let lastDraw = 0;
  function frame(ms) {
    if (!reduce) requestAnimationFrame(frame);
    if (document.hidden || ms - lastDraw < 33) return;
    const dt = Math.min((ms - (lastDraw || ms)) / 1000, 0.1);
    lastDraw = ms;
    const t = ms / 1000;
    const roll = t * 0.1;
    const cx = W / 2 + Math.sin(t * 0.2) * W * 0.03;
    const cy = H * 0.5 + Math.cos(t * 0.27) * H * 0.03;
    const unit = Math.min(W, H);

    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#100d1b";
    g.fillRect(0, 0, W, H);
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, unit * 0.75);
    core.addColorStop(0, "rgba(109, 63, 216, .16)");
    core.addColorStop(0.35, "rgba(80, 50, 170, .10)");
    core.addColorStop(1, "rgba(16, 13, 27, 0)");
    g.fillStyle = core;
    g.fillRect(0, 0, W, H);

    g.globalCompositeOperation = "lighter";
    for (const c of clouds) {
      c.z -= dt * 0.07;
      if (c.z <= 0.04) { c.z = 1; c.ang = rnd(0, TAU); c.rad = rnd(0.5, 1.25); c.s = rnd(0.7, 1.5); }
    }
    clouds.sort((a, b) => b.z - a.z);
    for (const c of clouds) {
      const persp = 1 / (c.z * 2.6 + 0.12);
      const a = c.ang + roll + (1 - c.z) * 0.5;
      const x = cx + Math.cos(a) * c.rad * unit * persp * 0.55;
      const y = cy + Math.sin(a) * c.rad * unit * persp * 0.55;
      const sz = unit * 0.5 * c.s * persp;
      const alpha = Math.min(1, (1 - c.z) * 3.2) * Math.min(1, c.z * 6) * 0.3;
      if (alpha <= 0.01) continue;
      g.globalAlpha = alpha;
      g.save();
      g.translate(x, y);
      g.rotate(c.rot + roll * 2);
      g.drawImage(c.sp, -sz / 2, -sz / 2, sz, sz);
      g.restore();
    }
    g.globalAlpha = 1;

    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 5; i++) {
      const z = ((i / 5) - (t * 0.07) % 0.2 + 1) % 1;
      const persp = 1 / (z * 2.6 + 0.12);
      const rr = unit * 0.5 * persp * 0.6;
      const al = Math.min(1, (1 - z) * 2.5) * Math.min(1, z * 5);
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const aa = roll * 1.4 + (k / 6) * TAU + z * 0.6;
        const px = cx + Math.cos(aa) * rr, py = cy + Math.sin(aa) * rr;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      g.strokeStyle = `rgba(200, 170, 255, ${(al * 0.16).toFixed(3)})`;
      g.lineWidth = 1;
      g.stroke();
    }
  }
  requestAnimationFrame(frame);
})();
