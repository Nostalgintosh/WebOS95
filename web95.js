(() => {
  // src/merge.ts
  function validateTree(root) {
    const ids = /* @__PURE__ */ new Set();
    function inspect(node, level) {
      if (level > 128 || !node || typeof node.name !== "string" || typeof node.id !== "string" || !node.id || ids.has(node.id) || Object.hasOwn(Object.prototype, node.id))
        throw Error("Invalid or duplicate folder or bookmark. Check the backup or conflicting moves.");
      ids.add(node.id);
      if (node.type === "folder" && Array.isArray(node.children)) {
        for (const child of node.children) inspect(child, level + 1);
      } else if (node.type !== "link" || typeof node.url !== "string") throw Error("Invalid folder or bookmark.");
    }
    if (root?.type !== "folder") throw Error("The root must be a folder.");
    inspect(root, 0);
  }

  // src/dom.ts
  function $(selector, root = document) {
    const node = root.querySelector(selector);
    if (!node) throw new Error(`Missing required element: ${selector}`);
    return node;
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character] ?? character);
  }

  // src/navigatorHelp.ts
  var preference = "minios.navigator.hideClip";
  var tips = {
    home: "Hello, time traveler! Pick a date in UTC and choose Find capture. Wayback may find a page from a different day.",
    archive: "Check both clocks! Requested is the time you picked. Actual is the capture Wayback found. If the preview is blank, try Open in Brave."
  };
  function voiceRank(voice) {
    const order = [/truvoice.*(?:adult\s*)?male\s*#?\s*3\b/i, /\bFred\b/i, /\bRalph\b/i, /\bAlbert\b/i];
    const n = order.findIndex((pattern) => pattern.test(voice.name));
    return n < 0 ? order.length : n;
  }
  function navigatorHelp(status, archived) {
    let hidden = false;
    try {
      hidden = localStorage.getItem(preference) === "1";
    } catch {
    }
    const trigger = el("button", "mn-clip"), tip = el("aside", "mn-tip");
    trigger.type = "button";
    tip.hidden = true;
    const title = el("b"), copy = el("p"), sprite = el("div", "mn-wave");
    sprite.setAttribute("aria-hidden", "true");
    const controls = el("div", "mn-voice");
    const choices = el("select");
    choices.setAttribute("aria-label", "Local voice");
    const play = el("button", null, "Play voice"), stop = el("button", null, "Stop");
    const info = el("small");
    info.setAttribute("role", "status");
    const hide = el("button"), done = el("button", null, "Got it");
    for (const button2 of [play, stop, hide, done]) button2.type = "button";
    function slider(label) {
      const field = el("label", null, label);
      const input = el("input");
      input.type = "range";
      input.min = "0.6";
      input.max = "1.4";
      input.step = "0.1";
      input.value = "1";
      field.append(input);
      controls.append(field);
      return input;
    }
    controls.append(choices, play, stop);
    const pitch = slider("Pitch"), rate = slider("Rate");
    controls.append(info);
    tip.append(sprite, title, copy, controls, hide, done);
    status.append(trigger, tip);
    const engine = window.speechSynthesis;
    let voices = [], speech = null;
    function updateControls() {
      play.disabled = !voices.length || !!speech;
      stop.disabled = !speech;
      choices.disabled = !voices.length || !!speech;
      pitch.disabled = rate.disabled = !voices.length || !!speech;
    }
    function refreshVoices() {
      if (tip.hidden || speech) return;
      const previous = choices.value;
      voices = (typeof SpeechSynthesisUtterance === "undefined" ? [] : engine?.getVoices() || []).filter((v) => v.localService && /^en\b/i.test(v.lang)).sort((a, b) => voiceRank(a) - voiceRank(b));
      choices.replaceChildren(...voices.map((v) => new Option(v.name, v.voiceURI)));
      if (voices.some((v) => v.voiceURI === previous)) choices.value = previous;
      if (!voices.length) choices.append(new Option("No local English voice", ""));
      choices.onchange = () => {
        const voice = voices[choices.selectedIndex];
        info.textContent = !voice ? "Voice unavailable. Text tips still work." : voiceRank(voice) === 0 ? "Local TruVoice" : "Local fallback \xB7 " + voice.name;
      };
      choices.dispatchEvent(new Event("change"));
      updateControls();
    }
    function silence() {
      if (speech) {
        speech = null;
        engine.cancel();
        info.textContent = "Stopped";
      }
      updateControls();
    }
    play.onclick = () => {
      const voice = voices[choices.selectedIndex];
      if (tip.hidden || !voice?.localService || speech) return;
      const line = new SpeechSynthesisUtterance(archived() ? tips.archive : tips.home);
      line.voice = voice;
      line.lang = voice.lang;
      line.pitch = +pitch.value;
      line.rate = +rate.value;
      speech = line;
      updateControls();
      info.textContent = "Playing locally \xB7 " + voice.name;
      function finish(message) {
        if (speech !== line) return;
        speech = null;
        info.textContent = message;
        updateControls();
      }
      line.onend = () => finish("Finished");
      line.onerror = () => finish("Voice unavailable. Choose another local voice.");
      try {
        engine.speak(line);
      } catch {
        finish("Could not play this voice.");
      }
    };
    stop.onclick = silence;
    function appearance() {
      trigger.classList.toggle("plain", hidden);
      trigger.textContent = hidden ? "Tips" : "";
      trigger.title = hidden ? "Browsing tips" : "Ask Clippy for a browsing tip";
      trigger.setAttribute("aria-label", trigger.title);
      trigger.setAttribute("aria-expanded", String(!tip.hidden));
      hide.textContent = hidden ? "Show Clippy" : "Hide Clippy";
      sprite.hidden = hidden;
      title.textContent = hidden ? "Browsing tip" : "A tip from Clippy";
    }
    function dismiss() {
      silence();
      tip.hidden = true;
      sprite.classList.remove("wave");
      trigger.setAttribute("aria-expanded", "false");
      engine?.removeEventListener("voiceschanged", refreshVoices);
    }
    trigger.onclick = () => {
      if (!tip.hidden) {
        dismiss();
        return;
      }
      tip.hidden = false;
      appearance();
      copy.textContent = archived() ? tips.archive : tips.home;
      if (!hidden) sprite.classList.add("wave");
      engine?.addEventListener("voiceschanged", refreshVoices);
      refreshVoices();
    };
    hide.onclick = () => {
      hidden = !hidden;
      try {
        localStorage.setItem(preference, hidden ? "1" : "0");
      } catch {
      }
      dismiss();
      appearance();
    };
    done.onclick = dismiss;
    appearance();
    function visibility() {
      if (document.hidden) dismiss();
    }
    function change(event) {
      if (event.key !== preference) return;
      hidden = event.newValue === "1";
      dismiss();
      appearance();
    }
    window.addEventListener("storage", change);
    document.addEventListener("visibilitychange", visibility);
    return { dismiss, close() {
      dismiss();
      window.removeEventListener("storage", change);
      document.removeEventListener("visibilitychange", visibility);
    } };
  }

  // src/tlds.ts
  var publicRoots = new Set(`
aaa aarp abb abbott abbvie abc able abogado abudhabi ac academy accenture accountant accountants aco
actor ad ads adult ae aeg aero aetna af afl africa ag agakhan agency ai
aig airbus airforce airtel akdn al alibaba alipay allfinanz allstate ally alsace alstom am amazon
americanexpress americanfamily amex amfam amica amsterdam analytics android anquan anz ao aol apartments app apple
aq aquarelle ar arab aramco archi army arpa art arte as asda asia associates at
athleta attorney au auction audi audible audio auspost author auto autos aw aws ax axa
az azure ba baby baidu banamex band bank bar barcelona barclaycard barclays barefoot bargains baseball
basketball bauhaus bayern bb bbc bbt bbva bcg bcn bd be beats beauty beer berlin
best bestbuy bet bf bg bh bharti bi bible bid bike bing bingo bio biz
bj black blackfriday blockbuster blog bloomberg blue bm bms bmw bn bnpparibas bo boats boehringer
bofa bom bond boo book booking bosch bostik boston bot boutique box br bradesco bridgestone
broadway broker brother brussels bs bt build builders business buy buzz bv bw by bz
bzh ca cab cafe cal call calvinklein cam camera camp canon capetown capital capitalone car
caravan cards care career careers cars casa case cash casino cat catering catholic cba cbn
cbre cc cd center ceo cern cf cfa cfd cg ch chanel channel charity chase
chat cheap chintai christmas chrome church ci cipriani circle cisco citadel citi citic city ck
cl claims cleaning click clinic clinique clothing cloud club clubmed cm cn co coach codes
coffee college cologne com commbank community company compare computer comsec condos construction consulting contact contractors
cooking cool coop corsica country coupon coupons courses cpa cr credit creditcard creditunion cricket crown
crs cruise cruises cu cuisinella cv cw cx cy cymru cyou cz dad dance data
date dating datsun day dclk dds de deal dealer deals degree delivery dell deloitte delta
democrat dental dentist desi design dev dhl diamonds diet digital direct directory discount discover dish
diy dj dk dm dnp do docs doctor dog domains dot download drive dtv dubai
dupont durban dvag dvr dz earth eat ec eco edeka edu education ee eg email
emerck energy engineer engineering enterprises epson equipment er ericsson erni es esq estate et eu
eurovision eus events exchange expert exposed express extraspace fage fail fairwinds faith family fan fans
farm farmers fashion fast fedex feedback ferrari ferrero fi fidelity fido film final finance financial
fire firestone firmdale fish fishing fit fitness fj fk flickr flights flir florist flowers fly
fm fo foo food football ford forex forsale forum foundation fox fr free fresenius frl
frogans frontier ftr fujitsu fun fund furniture futbol fyi ga gal gallery gallo gallup game
games gap garden gay gb gbiz gd gdn ge gea gent genting george gf gg
ggee gh gi gift gifts gives giving gl glass gle global globo gm gmail gmbh
gmo gmx gn godaddy gold goldpoint golf goodyear goog google gop got gov gp gq
gr grainger graphics gratis green gripe grocery group gs gt gu gucci guge guide guitars
guru gw gy hair hamburg hangout haus hbo hdfc hdfcbank health healthcare help here hermes
hiphop hisamitsu hitachi hiv hk hkt hm hn hockey holdings holiday homedepot homegoods homes homesense
honda horse hospital host hosting hot hotels hotmail house how hr hsbc ht hu hughes
hyatt hyundai ibm icbc ice icu id ie ieee ifm ikano il im imamat imdb
immo immobilien in inc industries infiniti info ing ink institute insurance insure int international intuit
investments io ipiranga iq ir irish is ismaili ist istanbul it itau itv jaguar java
jcb je jeep jetzt jewelry jio jll jm jmp jnj jo jobs joburg jot joy
jp jpmorgan jprs juegos kaufen kddi ke kerryhotels kerryproperties kfh kg kh ki kia kids
kim kindle kitchen kiwi km kn koeln komatsu kosher kp kpmg kpn kr krd kred
kuokgroup kw ky kyoto kz la lacaixa lamborghini lamer land landrover lanxess lasalle lat latino
latrobe law lawyer lb lc lds lease leclerc lefrak legal lego lexus lgbt li lidl
life lifeinsurance lifestyle lighting like lilly limited limo lincoln link live living lk llc llp
loan loans locker locus lol london lotte lotto love lpl lplfinancial lr ls lt ltd
ltda lu lundbeck luxe luxury lv ly ma madrid maif maison makeup man management mango
map market marketing markets marriott marshalls mattel mba mc mckinsey md me med media meet
melbourne meme memorial men menu merck merckmsd mg mh miami microsoft mil mini mint mit
mitsubishi mk ml mlb mls mm mma mn mo mobi mobile moda moe moi mom
monash money monster mormon mortgage moscow moto motorcycles mov movie mp mq mr ms msd
mt mtn mtr mu museum music mv mw mx my mz na nab nagoya name
navy nba nc ne nec net netbank netflix network neustar new news next nextdirect nexus
nf nfl ng ngo nhk ni nico nike nikon ninja nissan nissay nl no nokia
norton now nowruz nowtv np nr nra nrw ntt nu nyc nz obi observer office
okinawa olayan olayangroup ollo om omega one ong onl online ooo open oracle orange org
organic origins osaka otsuka ott ovh pa page panasonic paris pars partners parts party pay
pccw pe pet pf pfizer pg ph pharmacy phd philips phone photo photography photos physio
pics pictet pictures pid pin ping pink pioneer pizza pk pl place play playstation plumbing
plus pm pn pnc pohl poker politie porn post pr praxi press prime pro prod
productions prof progressive promo properties property protection pru prudential ps pt pub pw pwc py
qa qpon quebec quest racing radio re read realestate realtor realty recipes red redumbrella rehab
reise reisen reit reliance ren rent rentals repair report republican rest restaurant review reviews rexroth
rich richardli ricoh ril rio rip ro rocks rodeo rogers room rs rsvp ru rugby
ruhr run rw rwe ryukyu sa saarland safe safety sakura sale salon samsclub samsung sandvik
sandvikcoromant sanofi sap sarl sas save saxo sb sbi sbs sc scb schaeffler schmidt scholarships
school schule schwarz science scot sd se search seat secure security seek select sener services
seven sew sex sexy sfr sg sh shangrila sharp shell shia shiksha shoes shop shopping
shouji show si silk sina singles site sj sk ski skin sky skype sl sling
sm smart smile sn sncf so soccer social softbank software sohu solar solutions song sony
soy spa space sport spot sr srl ss st stada staples star statebank statefarm stc
stcgroup stockholm storage store stream studio study style su sucks supplies supply support surf surgery
suzuki sv swatch swiss sx sy sydney systems sz tab taipei talk taobao target tatamotors
tatar tattoo tax taxi tc tci td tdk team tech technology tel temasek tennis teva
tf tg th thd theater theatre tiaa tickets tienda tips tires tirol tj tjmaxx tjx
tk tkmaxx tl tm tmall tn to today tokyo tools top toray toshiba total tours
town toyota toys tr trade trading training travel travelers travelersinsurance trust trv tt tube tui
tunes tushu tv tvs tw tz ua ubank ubs ug uk unicom university uno uol
ups us uy uz va vacations vana vanguard vc ve vegas ventures verisign versicherung vet
vg vi viajes video vig viking villas vin vip virgin visa vision viva vivo vlaanderen
vn vodka volvo vote voting voto voyage vu wales walmart walter wang wanggou watch watches
weather weatherchannel web webcam weber website wed wedding weibo weir wf whoswho wien wiki williamhill
win windows wine winners wme woodside work works world wow ws wtc wtf xbox xerox
xin xn--11b4c3d xn--1ck2e1b xn--1qqw23a xn--2scrj9c xn--30rr7y xn--3bst00m xn--3ds443g xn--3e0b707e xn--3hcrj9c xn--3pxu8k xn--42c2d9a xn--45br5cyl xn--45brj9c xn--45q11c
xn--4dbrk0ce xn--4gbrim xn--54b7fta0cc xn--55qw42g xn--55qx5d xn--5su34j936bgsg xn--5tzm5g xn--6frz82g xn--6qq986b3xl xn--80adxhks xn--80ao21a xn--80aqecdr1a xn--80asehdb xn--80aswg xn--8y0a063a
xn--90a3ac xn--90ae xn--90ais xn--9dbq2a xn--9et52u xn--9krt00a xn--b4w605ferd xn--bck1b9a5dre4c xn--c1avg xn--c2br7g xn--cck2b3b xn--cckwcxetd xn--cg4bki xn--clchc0ea0b2g2a9gcd xn--czr694b
xn--czrs0t xn--czru2d xn--d1acj3b xn--d1alf xn--e1a4c xn--eckvdtc9d xn--efvy88h xn--fct429k xn--fhbei xn--fiq228c5hs xn--fiq64b xn--fiqs8s xn--fiqz9s xn--fjq720a xn--flw351e
xn--fpcrj9c3d xn--fzc2c9e2c xn--fzys8d69uvgm xn--g2xx48c xn--gckr3f0f xn--gecrj9c xn--gk3at1e xn--h2breg3eve xn--h2brj9c xn--h2brj9c8c xn--hxt814e xn--i1b6b1a6a2e xn--imr513n xn--io0a7i xn--j1aef
xn--j1amh xn--j6w193g xn--jlq480n2rg xn--jvr189m xn--kcrx77d1x4a xn--kprw13d xn--kpry57d xn--kput3i xn--l1acc xn--lgbbat1ad8j xn--mgb9awbf xn--mgba3a3ejt xn--mgba3a4f16a xn--mgba7c0bbn0a xn--mgbaam7a8h
xn--mgbab2bd xn--mgbah1a3hjkrd xn--mgbai9azgqp6j xn--mgbayh7gpa xn--mgbbh1a xn--mgbbh1a71e xn--mgbc0a9azcg xn--mgbca7dzdo xn--mgbcpq6gpa1a xn--mgberp4a5d4ar xn--mgbgu82a xn--mgbi4ecexp xn--mgbpl2fh xn--mgbt3dhd xn--mgbtx2b
xn--mgbx4cd0ab xn--mix891f xn--mk1bu44c xn--mxtq1m xn--ngbc5azd xn--ngbe9e0a xn--ngbrx xn--node xn--nqv7f xn--nqv7fs00ema xn--nyqy26a xn--o3cw4h xn--ogbpf8fl xn--otu796d xn--p1acf
xn--p1ai xn--pgbs0dh xn--pssy2u xn--q7ce6a xn--q9jyb4c xn--qcka1pmc xn--qxa6a xn--qxam xn--rhqv96g xn--rovu88b xn--rvc1e0am3e xn--s9brj9c xn--ses554g xn--t60b56a xn--tckwe
xn--tiq49xqyj xn--unup4y xn--vermgensberater-ctb xn--vermgensberatung-pwb xn--vhquv xn--vuq861b xn--w4r85el8fhu5dnra xn--w4rs40l xn--wgbh1c xn--wgbl6a xn--xhq521b xn--xkc2al3hye2a xn--xkc2dl3a5ee0h xn--y9a3aq xn--yfro4i67o
xn--ygbi2ammx xn--zfr164b xxx xyz yachts yahoo yamaxun yandex ye yodobashi yoga yokohama you youtube yt
yun za zappos zara zero zip zm zone zuerich zw
`.trim().split(/\s+/));

  // src/wayback.ts
  function webAddress(raw) {
    const value = raw.trim();
    if (!value || /[\s\\]/.test(value)) throw Error("Enter a public website address.");
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : "https://" + value);
    const host = url.hostname.replace(/\.$/, "");
    const parts = host.split(".");
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port || parts.length < 2 || !publicRoots.has(parts.at(-1)) || parts.some((part) => !/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(part)) || /(^|\.)(localhost|intranet|internal|local|localdomain|lan|home|corp|nip\.io|sslip\.io|localtest\.me|lvh\.me|home\.arpa|example\.(org|com|net))($|\.)/.test(host) || /(^|[.-])\d{1,3}([.-]\d{1,3}){3}($|[.-])/.test(host))
      throw Error("Use a public HTTP or HTTPS domain without credentials, IP addresses or custom ports.");
    url.hostname = host;
    return url.href;
  }
  function archiveAddress(raw) {
    const url = new URL(webAddress(raw));
    if (url.search) throw Error("Remove the query string before sharing this address with Wayback.");
    url.hash = "";
    return url.href;
  }
  function utcStamp(input) {
    const value = input.length === 16 ? input + ":00" : input;
    const date = /* @__PURE__ */ new Date(value + "Z");
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0, 19) !== value || +date > Date.now() || date.getUTCFullYear() < 1990)
      throw Error("Choose a valid past date and time in UTC, from 1990 onward.");
    return value.replace(/\D/g, "");
  }
  function isoTime(stamp) {
    return stamp.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:$6");
  }
  function waybackLink(url, stamp) {
    if (!/^\d{14}$/.test(stamp) || utcStamp(isoTime(stamp)) !== stamp) throw Error("Invalid archive date.");
    return "https://web.archive.org/web/" + stamp + "/" + archiveAddress(url);
  }
  async function closestCapture(url, stamp, signal) {
    if (utcStamp(isoTime(stamp)) !== stamp) throw Error("Invalid archive date.");
    const params = new URLSearchParams({ url: archiveAddress(url), timestamp: stamp });
    const result = await fetch("https://archive.org/wayback/available?" + params, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal
    });
    if (!result.ok) throw Error("Archive service returned HTTP " + result.status);
    const body = await result.json();
    if (body?.error) throw Error(body.error.code === "timeout" ? "Lookup timed out" : "Archive service error");
    const snapshots = body?.archived_snapshots;
    if (!snapshots || typeof snapshots !== "object" || Array.isArray(snapshots)) throw Error("Unexpected archive reply");
    const capture = snapshots.closest;
    if (!capture || capture.available === false) return null;
    const actual = String(capture.timestamp);
    if (!capture.available || String(capture.status) !== "200" || utcStamp(isoTime(actual)) !== actual)
      throw Error("Invalid archive result");
    const replay = new URL(capture.url);
    const prefix = "/web/" + actual + "/";
    if (!/^https?:$/.test(replay.protocol) || replay.hostname !== "web.archive.org" || replay.port || replay.username || replay.password || !replay.pathname.startsWith(prefix))
      throw Error("Unexpected replay address");
    return { actual, href: waybackLink(replay.pathname.slice(prefix.length) + replay.search, actual) };
  }
  var gallery = [
    ["NCSA Mosaic", "http://www.ncsa.uiuc.edu/SDG/Software/Mosaic/", "19961220005222"],
    ["Netscape", "http://www28.netscape.com/", "19970101040026"],
    ["Internet Explorer", "http://microsoft.com/ie/", "19981207070512"],
    ["Mozilla", "http://www.mozilla.org/", "20000125153750"]
  ];

  // src/navigator.ts
  var storageKey = "minios.navigator.v1";
  var empty = () => ({ History: [], Favorites: [] });
  function clearNavigator() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
    }
  }
  function library() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(data?.History) && Array.isArray(data?.Favorites)) return data;
    } catch {
    }
    return empty();
  }
  var same = (a, b) => a.url === b.url && a.stamp === b.stamp;
  var when = (stamp) => isoTime(stamp).replace("T", " ") + " UTC";
  function button(label, action) {
    const b = el("button", null, label);
    b.type = "button";
    b.onclick = action;
    return b;
  }
  function mountNavigator(body, root, folderIcon) {
    const nav = el("div", "mini-nav");
    const toolbar = el("div", "mn-tools");
    const globe = el("img", "mn-globe");
    globe.src = "assets/navigator.svg";
    globe.alt = "Mini Navigator";
    const back = button("\u25C0 Back", () => step(-1)), forward = button("Forward \u25B6", () => step(1));
    const reload = button("Reload", () => render(true));
    const home = button("Home", () => push({ folder: root() }));
    const star = button("\u2606 Save", toggleFavorite);
    star.title = "Toggle local favorite for the current page";
    const outside = button("Open in Brave \u2197", () => {
      try {
        const href = destination || webAddress(locationBox.value);
        window.open(href, "_blank", "noopener,noreferrer");
      } catch (e) {
        message(e.message);
      }
    });
    toolbar.append(
      back,
      forward,
      reload,
      home,
      star,
      button("Favorites", () => push({ shelf: "Favorites" })),
      button("History", () => push({ shelf: "History" })),
      globe
    );
    const address = el("form", "mn-row");
    const locationBox = el("input");
    locationBox.type = "text";
    locationBox.autocomplete = "off";
    locationBox.spellcheck = false;
    locationBox.placeholder = "Enter a public web address";
    locationBox.setAttribute("aria-label", "Location");
    const live = button("Go live", () => visit(locationBox.value));
    address.append(el("b", null, "Location"), locationBox, live, outside);
    address.onsubmit = (e) => {
      e.preventDefault();
      visit(locationBox.value);
    };
    function changeAddress() {
      const page = stack[index];
      if ("url" in page && page.stamp) {
        cancel();
        help.dismiss();
        destination = "";
        outside.disabled = true;
        star.disabled = true;
        pane.replaceChildren();
        message("No new request sent.");
        try {
          const stamp = utcStamp(date.value);
          destination = waybackLink(locationBox.value, stamp);
          outside.disabled = false;
          report.textContent = "Selected " + when(stamp) + " \xB7 Open in Brave goes directly to Wayback. Choose Find capture to verify.";
        } catch (error) {
          report.textContent = error.message;
        }
        return;
      }
      destination = "";
      star.disabled = true;
      outside.disabled = !locationBox.value.trim();
    }
    ;
    locationBox.oninput = changeAddress;
    const timebar = el("div", "mn-row mn-time");
    const date = el("input");
    date.type = "datetime-local";
    date.step = "1";
    date.value = "1997-01-01T00:00:00";
    date.setAttribute("aria-label", "Archive date and time UTC");
    date.oninput = () => {
      if ("stamp" in stack[index]) changeAddress();
    };
    timebar.append(
      el("b", null, "Wayback \xB7 UTC"),
      date,
      button("Find capture", () => visit(locationBox.value, date.value)),
      el("small", null, "Sends this public address and time to Internet Archive.")
    );
    const report = el("div", "mn-report");
    report.setAttribute("role", "status");
    const pane = el("div", "mn-page in");
    const status = el("div", "mn-status");
    const note = el("span"), privacy = el("span", null, "Local history");
    status.append(note, privacy);
    const help = navigatorHelp(status, () => {
      const page = stack[index];
      return "url" in page && !!page.stamp;
    });
    nav.append(toolbar, address, timebar, report, pane, status);
    body.append(nav);
    const results = /* @__PURE__ */ new WeakMap();
    let stack = [{ folder: root() }], index = 0, destination = "", revision = 0;
    let controller, timer, previewTimer;
    function cancel() {
      revision++;
      controller?.abort();
      clearTimeout(timer);
      clearTimeout(previewTimer);
      globe.classList.remove("busy");
    }
    function message(text) {
      note.textContent = text;
    }
    function save(data) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
        return true;
      } catch {
        privacy.textContent = "Storage unavailable";
        return false;
      }
    }
    function favoriteLabel() {
      const page = stack[index];
      star.disabled = !("url" in page);
      star.textContent = !star.disabled && library().Favorites.some((f) => same(f, page)) ? "\u2605 Saved" : "\u2606 Save";
    }
    function toggleFavorite() {
      const page = stack[index];
      if (!("url" in page)) return;
      const data = library(), found = data.Favorites.some((f) => same(f, page));
      data.Favorites = found ? data.Favorites.filter((f) => !same(f, page)) : [page, ...data.Favorites];
      if (save(data)) favoriteLabel();
    }
    function step(delta) {
      if (!stack[index + delta]) return;
      index += delta;
      void render(false);
    }
    function push(page) {
      stack = stack.slice(0, index + 1);
      index = stack.push(page) - 1;
      if ("url" in page) {
        const data = library();
        data.History = [page, ...data.History.filter((h) => !same(h, page))].slice(0, 100);
        save(data);
      }
      void render(true);
    }
    function visit(raw, selected) {
      try {
        push(selected === void 0 ? { url: webAddress(raw) } : { url: archiveAddress(raw), stamp: utcStamp(selected) });
      } catch (e) {
        message(e.message);
      }
    }
    function preview(href, id) {
      const frame = el("iframe");
      message("Loading isolated preview\u2026 If blocked, use Open in Brave.");
      frame.title = "Isolated website preview";
      frame.setAttribute("sandbox", "");
      frame.referrerPolicy = "no-referrer";
      globe.classList.add("busy");
      const finish = () => {
        if (revision !== id) return;
        globe.classList.remove("busy");
        message("Isolated preview \xB7 If blank or blocked, use Open in Brave.");
      };
      frame.onload = finish;
      frame.onerror = finish;
      previewTimer = window.setTimeout(finish, 1e4);
      frame.src = href;
      pane.replaceChildren(frame);
    }
    function showFolder(folder) {
      const banner = el("div", "mn-banner");
      const logo = globe.cloneNode();
      banner.append(logo, el("strong", null, "Mini Navigator"), el("span", null, "HOME"));
      const content = el("div", "mn-content");
      const folders = el("section");
      folders.append(el("h3", null, folder === root() ? "My MiniOS folders" : folder.name));
      const grid = el("div", "mn-grid");
      for (const n of folder.children) {
        const b = button(n.name, () => n.type === "folder" ? push({ folder: n }) : visit(n.url));
        const icon = el("img");
        icon.src = n.type === "folder" ? folderIcon : "assets/navigator.svg";
        icon.alt = "";
        b.prepend(icon);
        grid.append(b);
      }
      if (!folder.children.length) grid.append("Empty folder");
      folders.append(grid);
      if (folder === root()) {
        const first = button("Explore the WWW Virtual Library", () => visit("https://www.vlib.org/"));
        first.title = "Live \xB7 Web directory";
        folders.append(el("h3", "mn-feature", "On the Web"), first);
      }
      const museum = el("section", "mn-museum");
      museum.append(el("h3", null, "Browser time machine"), el("p", null, "Choose a saved Wayback date. This desktop simulates a browser. The captures come from Internet Archive."));
      for (const [name, url, stamp] of gallery) {
        const entry = button(name, () => visit(url, isoTime(stamp)));
        entry.prepend(el("b", null, stamp.slice(0, 4)));
        const direct = el("a", null, "Brave \u2197");
        direct.href = waybackLink(url, stamp);
        direct.title = "Open " + when(stamp) + " in Wayback";
        direct.target = "_blank";
        direct.rel = "noopener noreferrer";
        const row = el("div", "mn-era");
        row.append(entry, direct);
        museum.append(row);
      }
      content.append(folders, museum);
      pane.append(banner, content);
    }
    async function render(request) {
      cancel();
      const id = revision;
      help.dismiss();
      const page = stack[index];
      back.disabled = index === 0;
      forward.disabled = index === stack.length - 1;
      destination = "";
      locationBox.value = "";
      outside.disabled = true;
      favoriteLabel();
      report.textContent = "";
      pane.replaceChildren();
      pane.scrollTop = 0;
      message("Ready");
      if ("folder" in page) {
        showFolder(page.folder);
        return;
      }
      if ("shelf" in page) {
        const shelf = el("section", "mn-library");
        pane.append(shelf);
        shelf.append(el("h3", null, page.shelf + " \xB7 This browser only"));
        const rows = library()[page.shelf];
        if (!rows.length) shelf.append("Nothing saved yet.");
        for (const row of rows) {
          const line = el("div");
          line.append(
            button(
              (row.stamp ? "Wayback \xB7 " + when(row.stamp) : "Live") + " \u2014 " + row.url,
              () => visit(row.url, row.stamp ? isoTime(row.stamp) : void 0)
            ),
            button("Remove", () => {
              const data = library();
              data[page.shelf] = data[page.shelf].filter((f) => !same(f, row));
              if (save(data)) void render(false);
            })
          );
          shelf.append(line);
        }
        return;
      }
      locationBox.value = page.url;
      outside.disabled = false;
      if (!page.stamp) {
        destination = page.url;
        report.textContent = "Live \xB7 " + new URL(page.url).host;
        preview(destination, id);
        return;
      }
      date.value = isoTime(page.stamp);
      destination = waybackLink(page.url, page.stamp);
      const requested = "Requested " + when(page.stamp);
      const fallback = (reason) => {
        report.textContent = requested + "  \xB7  " + reason;
        const box = el("section", "mn-library");
        box.append(el("h3", null, reason), el("p", null, "Open the requested date in Brave to check the Wayback calendar or try a nearby capture."));
        const link = el("a", null, destination);
        link.href = destination;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        box.append(link);
        pane.replaceChildren(box);
        message("No live page substituted.");
      };
      function display(capture) {
        destination = capture.href;
        report.textContent = requested + "  \xB7  Actual capture " + when(capture.actual);
      }
      if (!request) {
        const previous = results.get(page);
        if (!previous) {
          fallback("Select Find capture to look up this date again");
          return;
        }
        display(previous);
        const panel = el("section", "mn-library");
        panel.append(button("Preview this capture", () => preview(previous.href, id)));
        pane.append(panel);
        message("Saved result \xB7 Choose Preview to reconnect to Wayback.");
        return;
      }
      results.delete(page);
      report.textContent = requested + "  \xB7  Looking up nearest capture\u2026";
      globe.classList.add("busy");
      controller = new AbortController();
      const current = controller;
      timer = window.setTimeout(() => current.abort(), 1e4);
      try {
        const capture = await closestCapture(page.url, page.stamp, current.signal);
        if (id !== revision) return;
        if (!capture) {
          fallback("No snapshot found");
          return;
        }
        results.set(page, capture);
        display(capture);
        preview(destination, id);
      } catch (error) {
        const timedOut = current.signal.aborted || error.message === "Lookup timed out";
        if (id === revision) fallback(!navigator.onLine ? "Offline" : timedOut ? "Lookup timed out" : "Archive lookup unavailable");
      } finally {
        if (id === revision) {
          clearTimeout(timer);
          if (!pane.querySelector("iframe")) globe.classList.remove("busy");
        }
      }
    }
    void render(false);
    function changed(event) {
      if (event.key !== storageKey) return;
      if ("shelf" in stack[index] && !locationBox.value) void render(false);
      else favoriteLabel();
    }
    window.addEventListener("storage", changed);
    return { dismiss: help.dismiss, close() {
      window.removeEventListener("storage", changed);
      cancel();
      help.close();
    } };
  }

  // src/themes.ts
  var AS_EXTENSION = /^(chrome|moz)-extension:$/.test(location.protocol);
  var WINDOWS_LOGO = "Windows_Logo_(1992-2001).svg";
  var svg = (source) => "data:image/svg+xml;utf8," + encodeURIComponent(source);
  var COTO_ECOSYSTEM_ICON = "assets/coto/icon.png";
  var sharedIcons = {
    terminal: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#000080"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#fff">&gt;_</text></svg>`),
    bash: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#0c0c0c"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#78dc52">$_</text></svg>`),
    zsh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="3" width="28" height="26" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" fill="#151515"/><text x="6" y="18" font-family="monospace" font-size="9" fill="#ff7ad9">%_</text></svg>`),
    cotosh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><defs><linearGradient id="cs" x1="4" y1="4" x2="28" y2="28"><stop stop-color="#8068ef"/><stop offset="1" stop-color="#2b214d"/></linearGradient></defs><rect x="2" y="3" width="28" height="26" rx="3" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><rect x="4" y="7" width="24" height="20" rx="1" fill="url(#cs)"/><text x="6" y="19" font-family="monospace" font-size="9" font-weight="bold" fill="#fff">CS\u203A</text><circle cx="25" cy="9" r="2" fill="#82e6bc"/></svg>`),
    npp: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M5 2h19l4 4v24H5z" fill="#fff" stroke="#000"/><path d="M24 2v5h5" fill="#c0c0c0" stroke="#000"/><rect x="7" y="5" width="15" height="4" fill="#249c3d"/><path d="M8 13h12M8 17h9M8 21h12" stroke="#555"/><rect x="18" y="19" width="12" height="12" fill="#249c3d" stroke="#000"/><path d="M24 21v8M20 25h8" stroke="#fff" stroke-width="2"/></svg>`),
    shutdown: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="17" r="11" fill="#c0c0c0" stroke="#000" stroke-width="1.5"/><path d="M16 5v12" stroke="#c00" stroke-width="4"/></svg>`),
    warn: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M16 2l14 27H2z" fill="#ffd700" stroke="#000" stroke-width="1.5"/><text x="13" y="26" font-family="serif" font-size="17" font-weight="bold">!</text></svg>`),
    coto: COTO_ECOSYSTEM_ICON
  };
  var win95Icons = {
    ...sharedIcons,
    folder: "assets/folder.ico",
    folderOpen: "assets/folder-open.ico",
    link: "assets/link.ico",
    notepad: "assets/notepad.ico",
    settings: "assets/settings.ico",
    computer: "assets/computer.ico",
    help: "assets/help.ico",
    find: "assets/find.ico",
    run: "assets/run.ico",
    win: "assets/flag.ico",
    recycle: "assets/recycle.ico",
    up: "assets/up.ico"
  };
  var cotoIcons = {
    folder: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 6h9l3 3h14v6H3z" fill="#1f5fa9"/><path d="M3 12h26v14H3z" fill="#4a89c9"/></svg>`),
    folderOpen: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 6h9l3 3h14v6H3z" fill="#1f5fa9"/><path d="M6 13h24l-4 13H2z" fill="#7fb4e2"/></svg>`),
    link: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#2ba39a"/><path d="M4 16h24M16 4c5 6 5 18 0 24M16 4c-5 6-5 18 0 24" stroke="#fff" stroke-width="1.5" fill="none"/></svg>`),
    terminal: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#12395f"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#eaf1f7">&gt;_</text></svg>`),
    bash: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#1b2733"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#5fcf7a">$_</text></svg>`),
    zsh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#1b2733"/><text x="6" y="20" font-family="monospace" font-size="10" fill="#39c2b8">%_</text></svg>`),
    cotosh: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="24" fill="#2f2a52"/><text x="5" y="20" font-family="monospace" font-size="10" fill="#fff">CS\u203A</text></svg>`),
    notepad: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M6 3h14l6 6v20H6z" fill="#fff" stroke="#1b2733" stroke-width="1.5"/><path d="M20 3v6h6" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><path d="M10 15h12M10 19h12M10 23h8" stroke="#5a6c7d" stroke-width="1.5"/></svg>`),
    npp: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 3h13l6 6v14H5z" fill="#fff" stroke="#1b2733" stroke-width="1.5"/><path d="M18 3v6h6" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><path d="M9 14h10M9 18h7" stroke="#5a6c7d" stroke-width="1.5"/><rect x="17" y="17" width="13" height="13" fill="#2ba39a"/><path d="M23.5 20v7M20 23.5h7" stroke="#fff" stroke-width="2"/></svg>`),
    settings: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="20" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="M7 13h18M7 20h18" stroke="#8496a6" stroke-width="1.5"/><rect x="9" y="10" width="6" height="6" fill="#1f5fa9"/><rect x="18" y="17" width="6" height="6" fill="#2ba39a"/></svg>`),
    /* the single root tree, the one idea the whole layout is built on */
    computer: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 11v6M4 17h24M4 17v4M16 17v4M28 17v4" stroke="#1b2733" stroke-width="1.5" fill="none"/><rect x="11" y="3" width="10" height="8" fill="#1f5fa9"/><rect x="1" y="21" width="6" height="6" fill="#4a89c9"/><rect x="13" y="21" width="6" height="6" fill="#4a89c9"/><rect x="25" y="21" width="6" height="6" fill="#4a89c9"/></svg>`),
    help: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#1f5fa9"/><text x="12" y="23" font-family="Helvetica,Arial,sans-serif" font-size="16" font-weight="bold" fill="#fff">?</text></svg>`),
    find: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="14" cy="14" r="8.5" fill="#fff" stroke="#1b2733" stroke-width="2"/><path d="m20 20 8 8" stroke="#1f5fa9" stroke-width="3.5" stroke-linecap="square"/></svg>`),
    run: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="20" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="M3 11h26" stroke="#1b2733" stroke-width="1.5"/><path d="m13 15 7 4.5-7 4.5z" fill="#2ba39a"/></svg>`),
    shutdown: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 10a10 10 0 1 0 14 0" stroke="#c0392b" stroke-width="3.5" fill="none"/><path d="M16 3v12" stroke="#c0392b" stroke-width="3.5"/></svg>`),
    /* the OS/Coto mark: a slash through a single square */
    win: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" fill="#12395f"/><path d="M21 5 11 27" stroke="#f3f6f9" stroke-width="3.2"/><rect x="5" y="5" width="6" height="6" fill="#2ba39a"/><rect x="21" y="21" width="6" height="6" fill="#e0a030"/></svg>`),
    recycle: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M7 9h18l-2 20H9z" fill="#8496a6" stroke="#1b2733" stroke-width="1.5"/><path d="M4 7h24M12 4h8v3h-8z" fill="#5a6c7d" stroke="#1b2733" stroke-width="1.5"/><path d="M13 14v10M19 14v10" stroke="#1b2733" stroke-width="1.5"/></svg>`),
    warn: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 3 30 29H2z" fill="#e0a030"/><path d="M16 12v9" stroke="#1b2733" stroke-width="3"/><rect x="14.5" y="23" width="3" height="3" fill="#1b2733"/></svg>`),
    up: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="3" y="4" width="26" height="24" fill="#eef1f4" stroke="#1b2733" stroke-width="1.5"/><path d="m16 8 8 9h-5v8h-6v-8H8z" fill="#1f5fa9"/></svg>`),
    coto: COTO_ECOSYSTEM_ICON
  };
  var macos9Icons = {
    ...sharedIcons,
    folder: "assets/mac/folder.png",
    folderOpen: "assets/mac/folder-open.png",
    link: "assets/mac/internet.png",
    notepad: "assets/mac/notepad.png",
    settings: "assets/mac/settings.png",
    computer: "assets/mac/computer.png",
    help: "assets/mac/help.png",
    find: "assets/mac/find.png",
    run: "assets/mac/run.png",
    win: "assets/mac/system.png",
    recycle: "assets/mac/trash.png",
    up: "assets/up.ico"
  };
  var THEMES = {
    win95: {
      id: "win95",
      name: "Windows 95",
      shortName: "MiniOS 95",
      blurb: "Windows desktop and taskbar",
      launcherLabel: "Start",
      launcherTitle: "Click here to begin",
      computerName: "My Computer",
      pathStyle: "win",
      shutdownMessage: "It\u2019s now safe to turn off your computer.",
      objects: { folder: "Folder", link: "Internet Shortcut" },
      icons: win95Icons,
      wallpapers: [
        { name: "Classic Flag", src: WINDOWS_LOGO, mode: "fit", size: 45, color: "#008080" },
        { name: "Windows 95", src: "Wallpaper/WindowsbyMicrosoft.webp", mode: "stretch", size: 100, color: "#3f70a5" },
        { name: "Vaporwave 95", src: "Wallpaper/aesthetic-background-ktolv5jc30xsjwm8.jpg", mode: "stretch", size: 100, color: "#25133b" },
        { name: "Green Hills", src: "Wallpaper/a7a20e9a4c0c5ed6af6cbaf3c268d701.jpg", mode: "stretch", size: 100, color: "#3a6ea5" }
      ],
      menu: { applications: "Programs", favorites: "Favorites", computer: "My Computer", settings: "Settings", shutdown: "Shut Down\u2026" }
    },
    macos9: {
      id: "macos9",
      name: "Mac OS 9",
      shortName: "MiniOS 9",
      blurb: "Platinum windows and menu bar",
      launcherLabel: "Menu",
      launcherTitle: "Apple menu",
      computerName: "Macintosh HD",
      pathStyle: "mac",
      shutdownMessage: "Your Macintosh is now ready to shut down.",
      objects: { folder: "Folder", link: "Internet Location" },
      icons: macos9Icons,
      wallpapers: [
        { name: "Mac OS 9 Blue", src: "assets/mac/mac-os-9-wallpaper.svg", mode: "tile", size: 100, color: "#5f89b4" },
        { name: "Clouds", src: "Wallpaper/Clouds_(Windows_95).png", mode: "stretch", size: 100, color: "#789bc1" }
      ],
      menu: { applications: "Applications", favorites: "Favorites", computer: "Macintosh HD", settings: "Control Panels", shutdown: "Shut Down\u2026" }
    },
    oscoto: {
      id: "oscoto",
      name: "OS/Coto",
      shortName: "MiniOS/Coto",
      blurb: "Status panels, menu bar, launch dock",
      launcherLabel: "Launch",
      launcherTitle: "OS/Coto launcher",
      computerName: "System Root",
      pathStyle: "coto",
      shutdownMessage: "OS/Coto has stopped. You can turn off the computer.",
      /* the Workplace Shell habit: everything on screen is an object, not a file */
      objects: { folder: "Folder object", link: "Data object" },
      icons: cotoIcons,
      wallpapers: [
        /* the pale dotted work surface the OS/Coto chrome is drawn for */
        { name: "Work Surface", src: "assets/coto/oscoto-dots.svg", mode: "tile", size: 100, color: "#ededed" },
        { name: "Unified Tree", src: "assets/coto/oscoto-tree.svg", mode: "fit", size: 62, color: "#1d2a35" },
        { name: "Coto Grid", src: "assets/coto/oscoto-grid.svg", mode: "tile", size: 100, color: "#16212b" }
      ],
      menu: { applications: "Software", favorites: "Favorites", computer: "System Root", settings: "Config", shutdown: "Shut Down\u2026" }
    }
  };
  function themeFor(appearance) {
    return appearance && THEMES[appearance] ? THEMES[appearance] : THEMES.win95;
  }
  function applyThemeIdentity(theme) {
    document.documentElement.dataset.os = theme.id;
    document.title = `${theme.shortName} \u2014 A nicer place to start`;
  }

  // src/browser.ts
  var labels = { tabs: "Windows & Tabs", bookmarks: "Browser Bookmarks", sessions: "Recently Closed" };
  async function granted(name) {
    return AS_EXTENSION && await chrome.permissions.contains({ permissions: [name] }).catch(() => false);
  }
  async function allow(name) {
    if (!AS_EXTENSION) throw Error("Open MiniOS as an extension to use browser features.");
    if (!await chrome.permissions.request({ permissions: [name] })) throw Error(labels[name] + " access was declined.");
  }
  async function liveTabs() {
    if (!await granted("tabs")) throw Error("Enable Windows & Tabs in Settings or Control Panels.");
    return (await chrome.tabs.query({ windowType: "normal" })).filter((t) => !t.incognito);
  }
  async function activate(id) {
    const tab = (await liveTabs()).find((t) => t.id === id);
    if (!tab) throw Error("Tab unavailable. Refresh the list.");
    await chrome.tabs.update(id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  }
  async function resumeTab() {
    await allow("tabs");
    const here = await chrome.tabs.getCurrent();
    const prev = (await liveTabs()).filter((t) => t.id !== here?.id && t.windowId === here?.windowId && t.lastAccessed).sort((a, b) => b.lastAccessed - a.lastAccessed)[0];
    if (!prev) throw Error("No previous tab available in this window.");
    await activate(prev.id);
  }
  async function reopenTab() {
    await allow("sessions");
    const id = (await chrome.sessions.getRecentlyClosed()).find((s) => s.tab?.sessionId)?.tab.sessionId;
    if (!id) throw Error("No recently closed tab available.");
    await chrome.sessions.restore(id);
  }
  function watchBrowser(refresh) {
    if (!AS_EXTENSION) return () => {
    };
    let timer = 0;
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(refresh, 120);
    };
    const permissions = [chrome.permissions.onAdded, chrome.permissions.onRemoved];
    let events = [];
    function bind() {
      events.forEach((e) => e.removeListener(schedule));
      events = [
        chrome.tabs.onCreated,
        chrome.tabs.onRemoved,
        chrome.tabs.onActivated,
        chrome.tabs.onUpdated,
        chrome.tabs.onMoved,
        chrome.tabs.onAttached,
        chrome.bookmarks?.onCreated,
        chrome.bookmarks?.onChanged,
        chrome.bookmarks?.onMoved,
        chrome.bookmarks?.onRemoved,
        chrome.bookmarks?.onChildrenReordered
      ].filter(Boolean);
      events.forEach((e) => e.addListener(schedule));
      schedule();
    }
    bind();
    permissions.forEach((e) => e.addListener(bind));
    window.addEventListener("focus", schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", schedule);
      permissions.forEach((e) => e.removeListener(bind));
      events.forEach((e) => e.removeListener(schedule));
    };
  }

  // src/coto.ts
  var COTO_TARGETS = [
    ["hosted-v0", "local C11 tree-walking interpreter"],
    ["macos-arm64", "constrained float / simmer Mach-O assembly subset"],
    ["x86_64-uefi", "checked ELF64 kernel image; loader and boot unverified"]
  ];
  var COTO_SAMPLES = {
    hello: {
      name: "HOLA-MINIOS.coto",
      label: "Hello, MiniOS",
      source: `# Struct: MiniOS_Session
- string system = "MiniOS/Coto"
- int ideas = 3
- bool ready = FIRE

---

func int main() {
    display("Hola from " .. MiniOS_Session.system .. "!\\n");
    display("Ideas connected: " .. MiniOS_Session.ideas .. "\\n");
    display("Ready: " .. MiniOS_Session.ready .. "\\n");
    return 0;
}
`
    },
    data: {
      name: "ORDER-TICKET.coto",
      label: "Markdown data card",
      source: `# Struct: Order_Ticket
## Customer_Info
- texto name = "Ada"
- entero table_number = 7
## Order_Details
- entero item_id = 42
- bool ready = FIRE

---

functio entero main() {
    imprimir("Ticket: " .. Order_Ticket.Customer_Info.name .. "\\n");
    imprimir("Table: " .. Order_Ticket.Customer_Info.table_number .. "\\n");
    imprimir("Item: " .. Order_Ticket.Order_Details.item_id .. "\\n");
    imprimir("Ready: " .. Order_Ticket.Order_Details.ready .. "\\n");
    retornar 0;
}
`
    },
    spanglish: {
      name: "SPANGLISH-MINIOS.coto",
      label: "Spanglish-Latin",
      source: `           IDENTIFICACION DIVISION.
           PROGRAM-ID. SPANGLISH-MINIOS.

           DATUM DIVISION.
           PROCEDIMIENTO DIVISION.

           FUNCTIO main() -> VACUO {
               TEXTO status_alerta = "Proceso Completo";
               bool listo = FIRE;
               IMPRIMIR(status_alerta .. "\\n");
               IMPRIMIR("Listo: " .. listo .. "\\n");
               RETORNAR;
           }
`
    }
  };
  var ExpressionError = class extends Error {
    constructor(message, position = 0) {
      super(message);
      this.position = position;
    }
    position;
  };
  function tokenizeExpression(source) {
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      const ch = source[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const quote = ch;
        const start = i++;
        let value = "", closed = false;
        while (i < source.length) {
          const next = source[i++];
          if (next === quote) {
            closed = true;
            break;
          }
          if (next === "\\") {
            if (i >= source.length) break;
            const escaped = source[i++];
            value += { n: "\n", r: "\r", t: "	", "\\": "\\", '"': '"', "'": "'" }[escaped] ?? escaped;
          } else value += next;
        }
        if (!closed) throw new ExpressionError("unterminated string literal", start);
        tokens.push({ kind: "string", value, position: start });
        continue;
      }
      if (/\d/.test(ch)) {
        const start = i;
        while (i < source.length && /[\d.]/.test(source[i])) i++;
        const value = source.slice(start, i);
        if (!/^\d+(?:\.\d+)?$/.test(value)) throw new ExpressionError("invalid numeric literal", start);
        tokens.push({ kind: "number", value, position: start });
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        const start = i++;
        while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
        while (source[i] === "." && source[i + 1] !== "." && /[A-Za-z_]/.test(source[i + 1] || "")) {
          i += 2;
          while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
        }
        const value = source.slice(start, i);
        tokens.push({
          kind: /^(and|or|not)$/.test(value) ? "operator" : "identifier",
          value,
          position: start
        });
        continue;
      }
      const pair = source.slice(i, i + 2);
      if (["..", "==", "!=", "<=", ">=", "&&", "||"].includes(pair)) {
        tokens.push({ kind: "operator", value: pair, position: i });
        i += 2;
        continue;
      }
      if ("+-*/%()!<>".includes(ch)) {
        tokens.push({ kind: "operator", value: ch, position: i });
        i++;
        continue;
      }
      throw new ExpressionError(`unexpected token '${ch}'`, i);
    }
    tokens.push({ kind: "eof", value: "", position: source.length });
    return tokens;
  }
  function valueText(value) {
    return typeof value === "boolean" ? value ? "FIRE" : "HOLD" : String(value);
  }
  function evaluateExpression(source, variables) {
    const tokens = tokenizeExpression(source);
    let at = 0;
    const peek = () => tokens[at];
    const take = (value) => {
      const token = tokens[at];
      if (value != null && token.value !== value) throw new ExpressionError(`expected '${value}'`, token.position);
      at++;
      return token;
    };
    const numeric = (value, token) => {
      if (typeof value !== "number" || !Number.isSafeInteger(value)) throw new ExpressionError("numeric expression requires a checked int value", token.position);
      return value;
    };
    const checked = (value, token) => {
      if (!Number.isSafeInteger(value)) throw new ExpressionError("integer overflow in checked Coto expression", token.position);
      return value;
    };
    const truthy = (value, token) => {
      if (typeof value !== "boolean") throw new ExpressionError("boolean expression requires FIRE or HOLD", token.position);
      return value;
    };
    const primary = () => {
      const token = peek();
      if (token.kind === "number") {
        take();
        const value = Number(token.value);
        if (!Number.isSafeInteger(value)) throw new ExpressionError("decimal literals are not executable in the hosted int preview", token.position);
        return value;
      }
      if (token.kind === "string") {
        take();
        return token.value;
      }
      if (token.kind === "identifier") {
        take();
        const name = token.value;
        if (/^FIRE$/i.test(name) || /^true$/i.test(name)) return true;
        if (/^HOLD$/i.test(name) || /^false$/i.test(name)) return false;
        const variable = variables.get(name);
        if (!variable) throw new ExpressionError(`unknown identifier '${name}'`, token.position);
        return variable.value;
      }
      if (token.value === "(") {
        take("(");
        const value = logicalOr();
        take(")");
        return value;
      }
      throw new ExpressionError("expected a value", token.position);
    };
    const unary = () => {
      const token = peek();
      if (token.value === "-") {
        take();
        return -numeric(unary(), token);
      }
      if (token.value === "!" || token.value === "not") {
        take();
        return !truthy(unary(), token);
      }
      return primary();
    };
    const multiply = () => {
      let left = unary();
      while (["*", "/", "%"].includes(peek().value)) {
        const operator = take();
        const right = numeric(unary(), operator);
        const first = numeric(left, operator);
        if ((operator.value === "/" || operator.value === "%") && right === 0) throw new ExpressionError("division by zero", operator.position);
        left = checked(operator.value === "*" ? first * right : operator.value === "/" ? Math.trunc(first / right) : first % right, operator);
      }
      return left;
    };
    const add = () => {
      let left = multiply();
      while (["+", "-"].includes(peek().value)) {
        const operator = take();
        const right = numeric(multiply(), operator);
        const first = numeric(left, operator);
        left = checked(operator.value === "+" ? first + right : first - right, operator);
      }
      return left;
    };
    const concat = () => {
      let left = add();
      while (peek().value === "..") {
        take();
        left = valueText(left) + valueText(add());
      }
      return left;
    };
    const compare = () => {
      let left = concat();
      while (["<", "<=", ">", ">="].includes(peek().value)) {
        const operator = take();
        const right = numeric(concat(), operator);
        const first = numeric(left, operator);
        left = operator.value === "<" ? first < right : operator.value === "<=" ? first <= right : operator.value === ">" ? first > right : first >= right;
      }
      return left;
    };
    const equality = () => {
      let left = compare();
      while (["==", "!="].includes(peek().value)) {
        const operator = take();
        const right = compare();
        left = operator.value === "==" ? left === right : left !== right;
      }
      return left;
    };
    const and = () => {
      let left = equality();
      while (peek().value === "&&" || peek().value === "and") {
        const operator = take();
        const right = equality();
        left = truthy(left, operator) && truthy(right, operator);
      }
      return left;
    };
    const or = () => {
      let left = and();
      while (peek().value === "||" || peek().value === "or") {
        const operator = take();
        const right = and();
        left = truthy(left, operator) || truthy(right, operator);
      }
      return left;
    };
    const logicalOr = () => or();
    const result = logicalOr();
    if (peek().kind !== "eof") throw new ExpressionError(`unexpected token '${peek().value}'`, peek().position);
    return result;
  }
  function stripComments(source) {
    let out = "", mode = "code", quote = "";
    for (let i = 0; i < source.length; i++) {
      const ch = source[i], next = source[i + 1];
      if (mode === "line") {
        if (ch === "\n") {
          mode = "code";
          out += ch;
        } else out += " ";
      } else if (mode === "block") {
        if (ch === "*" && next === "/") {
          out += "  ";
          i++;
          mode = "code";
        } else out += ch === "\n" ? "\n" : " ";
      } else if (mode === "string") {
        out += ch;
        if (ch === "\\" && next != null) {
          out += next;
          i++;
        } else if (ch === quote) mode = "code";
      } else if (ch === "/" && next === "/") {
        out += "  ";
        i++;
        mode = "line";
      } else if (ch === "/" && next === "*") {
        out += "  ";
        i++;
        mode = "block";
      } else if (ch === "-" && next === "-" && source[i + 2] !== "-" && (i === 0 || /[\s;]/.test(source[i - 1]))) {
        out += "  ";
        i++;
        mode = "line";
      } else {
        out += ch;
        if (ch === '"' || ch === "'") {
          mode = "string";
          quote = ch;
        }
      }
    }
    return out;
  }
  function lineColumn(source, index) {
    const before = source.slice(0, Math.max(0, index));
    const lines = before.split("\n");
    return { line: lines.length, column: (lines[lines.length - 1]?.length || 0) + 1 };
  }
  function findClosingBrace(source, open) {
    let depth = 0, quote = "";
    for (let i = open; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) return i;
    }
    return -1;
  }
  function splitStatements(body, offset) {
    const statements = [];
    let start = 0, quote = "", parens = 0;
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === "(") parens++;
      else if (ch === ")") parens--;
      else if (ch === ";" && parens === 0) {
        const raw = body.slice(start, i);
        const leading2 = raw.search(/\S/);
        if (leading2 >= 0) statements.push({ text: raw.trim(), index: offset + start + leading2 });
        start = i + 1;
      }
    }
    const rest = body.slice(start);
    const leading = rest.search(/\S/);
    return { statements, trailing: leading >= 0 ? { text: rest.trim(), index: offset + start + leading } : null };
  }
  function canonicalType(spelling) {
    if (/^(entero|ENTERO)$/.test(spelling)) return "int";
    if (/^(texto|TEXTO)$/.test(spelling)) return "string";
    if (/^(vacuo|VACUO)$/.test(spelling)) return "void";
    return spelling.toLowerCase();
  }
  function defaultValue(type) {
    return type === "int" || type === "float" ? 0 : type === "string" ? "" : false;
  }
  function parseMarkdownData(clean, variables, addDiagnostic) {
    const first = clean.search(/\S/);
    if (first < 0 || clean[first] !== "#") return { source: clean, rootName: "", active: false };
    const lines = clean.match(/.*(?:\n|$)/g)?.filter((line) => line.length) || [];
    const headings = [];
    let offset = 0, previousLevel = 0, handoff = -1, rootName = "";
    for (const rawLine of lines) {
      const line = rawLine.endsWith("\n") ? rawLine.slice(0, -1) : rawLine;
      const trimmed = line.trim();
      if (trimmed === "---") {
        handoff = offset + rawLine.length;
        break;
      }
      if (!trimmed) {
        offset += rawLine.length;
        continue;
      }
      const heading = /^\s*(#{1,32})\s+(?:(?:Struct|STRUCT):\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(line);
      if (heading) {
        const level = heading[1].length;
        if (!rootName && level !== 1)
          addDiagnostic("error", "COTO1201", "the first Markdown data heading must use one '#'", offset);
        if (previousLevel && level > previousLevel + 1)
          addDiagnostic("error", "COTO1202", "Markdown data heading depth may increase by only one level", offset);
        headings[level - 1] = heading[2];
        headings.length = level;
        previousLevel = level;
        if (!rootName) rootName = heading[2];
        offset += rawLine.length;
        continue;
      }
      const field = /^\s*-\s+(int|entero|ENTERO|float|string|texto|TEXTO|bool)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s*=\s*(.+?))?\s*$/.exec(line);
      if (field) {
        if (!headings.length) {
          addDiagnostic("error", "COTO1203", "a Markdown data field requires a heading", offset);
          offset += rawLine.length;
          continue;
        }
        const type = canonicalType(field[1]);
        const name = [...headings, field[2]].join(".");
        const expression = field[3];
        if (type === "float") {
          addDiagnostic("error", "COTO1204", "float data fields require the constrained macOS ARM64 backend; MiniOS cannot execute them", offset);
          offset += rawLine.length;
          continue;
        }
        try {
          const value = expression == null ? defaultValue(type) : evaluateExpression(expression, variables);
          const actual = typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
          if (actual !== type) throw new ExpressionError("type mismatch: " + name + " expects " + type + ", received " + actual);
          variables.set(name, { type, value });
        } catch (error) {
          const issue = error instanceof ExpressionError ? error : new ExpressionError(String(error));
          const expressionAt = expression == null ? 0 : Math.max(0, line.indexOf(expression));
          addDiagnostic("error", "COTO1205", issue.message, offset + expressionAt + issue.position);
        }
        offset += rawLine.length;
        continue;
      }
      addDiagnostic("error", "COTO1206", "expected a Markdown heading, typed '-' field, or '---' execution handoff", offset);
      offset += rawLine.length;
    }
    if (handoff < 0) {
      addDiagnostic("error", "COTO1207", "Markdown data card is missing its '---' execution handoff", Math.max(0, clean.length - 1));
      handoff = clean.length;
    }
    const masked = clean.slice(0, handoff).replace(/[^\n]/g, " ") + clean.slice(handoff);
    return { source: masked, rootName, active: true };
  }
  function compileCoto(source) {
    let clean = stripComments(source);
    const diagnostics = [];
    const variables = /* @__PURE__ */ new Map();
    const addDiagnostic = (severity, code, message, index) => {
      diagnostics.push({ severity, code, message, ...lineColumn(source, index) });
    };
    const markdown = parseMarkdownData(clean, variables, addDiagnostic);
    clean = markdown.source;
    const programId = clean.match(/PROGRAM-ID\.\s+([A-Z0-9-]+)\s*\./i)?.[1] || (markdown.rootName ? markdown.rootName.replace(/_/g, "-").toUpperCase() : "UNTITLED-COTO");
    if (!markdown.active && !/(?:IDENTIFICATION|IDENTIFICACION)\s+DIVISION\./.test(clean))
      addDiagnostic("warning", "COTO2001", "IDENTIFICATION DIVISION or a Markdown data card is recommended for a visible program contract", 0);
    if (!markdown.active && !/(?:PROCEDURE|PROCEDIMIENTO)\s+DIVISION\./.test(clean))
      addDiagnostic("warning", "COTO2002", "PROCEDURE DIVISION is recommended for executable source", 0);
    const typeWord = "(?:int|entero|ENTERO|float|string|texto|TEXTO|bool|void|vacuo|VACUO)";
    const mainPattern = new RegExp(
      "(?:func|functio|FUNCTIO)\\s+(?:(?<prefix>" + typeWord + ")\\s+main\\s*\\(\\s*\\)|main\\s*\\(\\s*\\)\\s*->\\s*(?<postfix>" + typeWord + "))\\s*\\{"
    );
    const main = mainPattern.exec(clean);
    if (!main) {
      addDiagnostic("error", "COTO1001", "expected 'func int main() {' or 'FUNCTIO main() -> VACUO {' entry point", 0);
      return { ok: false, programId, output: "", returnCode: 1, diagnostics, instructions: 0, variables: {} };
    }
    const mainType = canonicalType(main.groups?.prefix || main.groups?.postfix || "int");
    if (!["int", "void"].includes(mainType))
      addDiagnostic("error", "COTO1004", "the MiniOS hosted entry point must return int/entero or void/vacuo", main.index);
    const open = clean.indexOf("{", main.index), close = findClosingBrace(clean, open);
    if (close < 0) {
      addDiagnostic("error", "COTO1002", "main function is missing a closing '}'", open);
      return { ok: false, programId, output: "", returnCode: 1, diagnostics, instructions: 0, variables: {} };
    }
    const { statements, trailing } = splitStatements(clean.slice(open + 1, close), open + 1);
    if (trailing) addDiagnostic("error", "COTO1003", `missing semicolon after '${trailing.text.slice(0, 28)}${trailing.text.length > 28 ? "\u2026" : ""}'`, trailing.index);
    let output = "", returnCode = 0, returned = false, instructions = 0;
    const qualifiedName = "[A-Za-z_][A-Za-z0-9_]*(?:\\.[A-Za-z_][A-Za-z0-9_]*)*";
    const declarationPattern = new RegExp(
      "^(int|entero|ENTERO|float|string|texto|TEXTO|bool)\\s+([A-Za-z_][A-Za-z0-9_]*)(?:\\s*=\\s*([\\s\\S]+))?$"
    );
    const assignmentPattern = new RegExp("^(" + qualifiedName + ")\\s*=\\s*([\\s\\S]+)$");
    const incrementPattern = new RegExp("^(" + qualifiedName + ")(\\+\\+|--)$");
    for (const statement of statements) {
      if (returned) {
        addDiagnostic("warning", "COTO2004", "unreachable statement after return", statement.index);
        continue;
      }
      try {
        let match;
        if (match = /^(?:display|print|printf|DISPLAY|imprimir|IMPRIMIR)\s*\(([\s\S]*)\)$/.exec(statement.text)) {
          output += valueText(evaluateExpression(match[1], variables));
          instructions++;
        } else if (match = /^makefirst\s*\(([\s\S]*)\)$/i.exec(statement.text)) {
          throw new ExpressionError("makefirst is reserved roadmap syntax; the reference v0 lexer and parser do not implement it");
        } else if (match = /^(?:return|retornar|RETORNAR)(?:\s+([\s\S]+))?$/.exec(statement.text)) {
          if (mainType === "void") {
            if (match[1] != null) throw new ExpressionError("a void/vacuo main cannot return a value");
          } else {
            if (match[1] == null) throw new ExpressionError("an int/entero main must return a checked integer value");
            const value = evaluateExpression(match[1], variables);
            if (typeof value !== "number" || !Number.isSafeInteger(value)) throw new ExpressionError("main must return a checked int value");
            returnCode = value;
          }
          returned = true;
          instructions++;
        } else if (match = declarationPattern.exec(statement.text)) {
          const type = canonicalType(match[1]), name = match[2];
          if (type === "float") throw new ExpressionError("float execution requires the constrained macOS ARM64 backend");
          if (variables.has(name)) throw new ExpressionError("duplicate variable '" + name + "'");
          const value = match[3] != null ? evaluateExpression(match[3], variables) : defaultValue(type);
          const actual = typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
          if (actual !== type || type === "int" && !Number.isSafeInteger(value))
            throw new ExpressionError("type mismatch: " + name + " expects " + type + ", received " + actual);
          variables.set(name, { type, value });
          instructions++;
        } else if (match = assignmentPattern.exec(statement.text)) {
          const variable = variables.get(match[1]);
          if (!variable) throw new ExpressionError("unknown identifier '" + match[1] + "'");
          const value = evaluateExpression(match[2], variables);
          const actual = typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
          if (actual !== variable.type)
            throw new ExpressionError("type mismatch: " + match[1] + " expects " + variable.type + ", received " + actual);
          variable.value = value;
          instructions++;
        } else if (match = incrementPattern.exec(statement.text)) {
          const variable = variables.get(match[1]);
          if (!variable) throw new ExpressionError("unknown identifier '" + match[1] + "'");
          if (variable.type !== "int" || typeof variable.value !== "number")
            throw new ExpressionError("increment and decrement require a checked int value");
          const next = variable.value + (match[2] === "++" ? 1 : -1);
          if (!Number.isSafeInteger(next)) throw new ExpressionError("integer overflow in checked Coto expression");
          variable.value = next;
          instructions++;
        } else {
          throw new ExpressionError("statement is outside the MiniOS hosted preview subset");
        }
      } catch (error) {
        const expressionError = error instanceof ExpressionError ? error : new ExpressionError(String(error));
        addDiagnostic("error", "COTO1100", expressionError.message, statement.index + expressionError.position);
      }
    }
    if (mainType === "int" && !returned && !diagnostics.some((item) => item.severity === "error"))
      addDiagnostic("warning", "COTO2003", "integer main has no explicit return; preview uses RETURN-CODE 0", close);
    const variableRecord = Object.fromEntries(variables.entries());
    return { ok: !diagnostics.some((item) => item.severity === "error"), programId, output, returnCode, diagnostics, instructions, variables: variableRecord };
  }
  function checksum(source) {
    let hash = 2166136261;
    for (let i = 0; i < source.length; i++) {
      hash ^= source.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  }
  function buildCotoModule(source, result) {
    if (!result.ok) return null;
    return {
      format: "minios-vmcoto-preview/1",
      programId: result.programId,
      checksum: checksum(source),
      bytes: new TextEncoder().encode(source).length + result.instructions * 8 + 24,
      instructions: result.instructions,
      capabilities: ["console.display"]
    };
  }

  // src/cotoshell.ts
  var svg2 = (source) => "data:image/svg+xml;utf8," + encodeURIComponent(source);
  var PANEL_ICONS = {
    main: svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="20" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="5" y="7" width="22" height="14" fill="#12395f"/><path d="M9 21h14" stroke="#4a89c9" stroke-width="1.5"/><rect x="11" y="25" width="10" height="4" fill="#8496a6"/></svg>`),
    drivers: svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="8" y="6" width="16" height="20" fill="#1b2733"/><rect x="11" y="9" width="10" height="14" fill="#2f4152"/><path d="M4 10h4M4 16h4M4 22h4M24 10h4M24 16h4M24 22h4" stroke="#8496a6" stroke-width="2"/><rect x="13" y="11" width="6" height="3" fill="#2ba39a"/></svg>`),
    systems: svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="7" y="3" width="18" height="26" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="10" y="6" width="12" height="4" fill="#1f5fa9"/><rect x="10" y="12" width="12" height="4" fill="#8496a6"/><rect x="10" y="18" width="12" height="4" fill="#8496a6"/><rect x="10" y="24" width="4" height="2" fill="#2ba39a"/></svg>`),
    network: svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect x="2" y="3" width="14" height="10" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="4" y="5" width="10" height="6" fill="#12395f"/><rect x="16" y="19" width="14" height="10" fill="#dfe6ec" stroke="#1b2733" stroke-width="1.5"/><rect x="18" y="21" width="10" height="6" fill="#12395f"/><path d="M9 13v5h14v1" stroke="#2ba39a" stroke-width="2" fill="none"/></svg>`)
  };
  var SPEAKER_ON = svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="#1b2733"/><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" stroke="#1b2733" stroke-width="2" fill="none"/></svg>`);
  var SPEAKER_OFF = svg2(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="#8496a6"/><path d="m16 9 6 6M22 9l-6 6" stroke="#c0392b" stroke-width="2"/></svg>`);
  var APPS = [
    { id: "files", label: "File Manager", kind: "explorer", title: "Browse the system root" },
    { id: "web", label: "Mini Navigator", kind: "navigator", title: "Browse live sites or Wayback captures" },
    { id: "notes", label: "Notes", kind: "notepad", title: "Open the scratch pad" },
    { id: "terminal", label: "Terminal", kind: "terminal", title: "Open a terminal" },
    { id: "editor", label: "Text Editor", kind: "npp", title: "Open MiniEditor" },
    { id: "control", label: "Control Panel", kind: "settings", title: "Open settings" }
  ];
  var MENUS = [
    { name: "system", label: "OS/Coto" },
    { name: "file", label: "File" },
    { name: "edit", label: "Edit" },
    { name: "view", label: "View" },
    { name: "go", label: "Go" },
    { name: "windows", label: "Windows" },
    { name: "help", label: "Help" }
  ];
  var WORKSPACES = 9;
  var LOCK_KEYS = [
    { key: "CapsLock", label: "CAPS" },
    { key: "NumLock", label: "NUM" },
    { key: "ScrollLock", label: "SCRL" }
  ];
  var two = (n) => String(n).padStart(2, "0");
  function panelRow(left, right) {
    const row = el("div", "coto-row");
    const key = el("span", "coto-row-k", left);
    const value = el("span", "coto-row-v", right);
    row.append(key, value);
    return { row, key, value };
  }
  function createCotoShell(hooks) {
    const root = document.documentElement;
    let active = false;
    let workspace = 1;
    let openMenu = null;
    let topSize = 0, dockSize = 0;
    const chrome2 = el("div", "coto-chrome");
    chrome2.id = "coto-chrome";
    const panels = el("div", "coto-panels");
    const panel = (name, icon, keyWidth, rows) => {
      const box = el("section", "coto-panel");
      box.style.setProperty("--coto-k", keyWidth);
      box.append(el("div", "coto-panel-name", name));
      const body = el("div", "coto-panel-body");
      const art = el("img", "coto-panel-icon");
      art.src = icon;
      art.alt = "";
      const list = el("div", "coto-panel-rows");
      const cells = rows.map(([left, right]) => {
        const built = panelRow(left, right);
        list.appendChild(built.row);
        return built;
      });
      const led = el("i", "coto-led is-on");
      body.append(art, list, led);
      box.appendChild(body);
      panels.appendChild(box);
      return { cells, led };
    };
    const mainPanel = panel("MAIN", PANEL_ICONS.main, "7ch", [
      ["OS/Coto", hooks.release.version],
      ["Build", hooks.release.build],
      ["Uptime", "00:00:00"]
    ]);
    const driversPanel = panel("DRIVERS", PANEL_ICONS.drivers, "3ch", [
      ["0", "Loaded"],
      ["0", "Conflicts"]
    ]);
    const systemsPanel = panel("SYSTEMS", PANEL_ICONS.systems, "7ch", [
      ["Memory", "\u2014"],
      ["CPU", "\u2014"]
    ]);
    const networkPanel = panel("NETWORK", PANEL_ICONS.network, "7ch", [
      ["TCP/IP", "1.0"],
      ["Link:", "\u2014"]
    ]);
    const clockPanel = el("section", "coto-panel coto-panel--clock");
    const clockTime = el("div", "coto-clock-time");
    const clockDigits = el("span", "coto-clock-digits", "--:--");
    const clockSuffix = el("span", "coto-clock-suffix");
    clockTime.append(clockDigits, clockSuffix);
    const clockDate = el("div", "coto-clock-date", "---");
    clockPanel.append(clockTime, clockDate);
    panels.appendChild(clockPanel);
    const menubar = el("div", "coto-menubar");
    const menuStrip = el("div", "coto-menus");
    menuStrip.setAttribute("role", "menubar");
    MENUS.forEach((entry) => {
      const button2 = el("button", "coto-menu" + (entry.name === "system" ? " coto-menu--brand" : ""), entry.label);
      button2.type = "button";
      button2.setAttribute("role", "menuitem");
      button2.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const wasOpen = openMenu === entry.name;
        hooks.hideMenus();
        openMenu = null;
        if (wasOpen) return;
        hooks.click();
        openMenu = entry.name;
        if (entry.name === "system") {
          hooks.openLauncher();
          return;
        }
        const box = button2.getBoundingClientRect();
        hooks.showMenu(box.left, box.bottom + 2, entry.name === "windows" ? windowEntries() : hooks.menuEntries(entry.name));
      });
      menuStrip.appendChild(button2);
    });
    const spaces = el("div", "coto-spaces");
    spaces.setAttribute("role", "group");
    spaces.setAttribute("aria-label", "Workspaces");
    const spaceButtons = [];
    for (let n = 1; n <= WORKSPACES; n++) {
      const button2 = el("button", "coto-space", String(n));
      button2.type = "button";
      button2.title = `Workspace ${n}`;
      button2.setAttribute("aria-label", `Workspace ${n}`);
      button2.onclick = () => setWorkspace(n);
      spaceButtons.push(button2);
      spaces.appendChild(button2);
    }
    menubar.append(menuStrip, spaces);
    chrome2.append(panels, menubar);
    const dock = el("div", "coto-dock");
    dock.id = "coto-dock";
    const dockApps = el("div", "coto-dock-apps");
    const appTiles = APPS.map((app) => {
      const tile = el("button", "coto-app");
      tile.type = "button";
      tile.title = app.title;
      const art = el("img");
      art.src = hooks.appIcon(app.id);
      art.alt = "";
      const led = el("i", "coto-led");
      tile.append(art, el("span", "coto-app-label", app.label), led);
      tile.onclick = () => launch(app.id, app.kind);
      dockApps.appendChild(tile);
      return { app, art, led };
    });
    const status = el("div", "coto-dock-status");
    const statusTasks = el("div", "coto-status-line", "No active tasks");
    const statusState = el("div", "coto-status-line", "System Ready");
    status.append(statusTasks, statusState);
    const shellBadge = el("button", "coto-shellbadge", "PS");
    shellBadge.type = "button";
    shellBadge.onclick = () => hooks.cycleShell();
    const indicators = el("div", "coto-indicators");
    const lockLeds = LOCK_KEYS.map((lock) => {
      const wrap = el("span", "coto-ind");
      const led = el("i", "coto-led");
      wrap.append(led, el("span", null, lock.label));
      indicators.appendChild(wrap);
      return { lock, led };
    });
    const volume = el("button", "coto-volume");
    volume.type = "button";
    const volumeArt = el("img");
    volumeArt.alt = "";
    volume.appendChild(volumeArt);
    volume.onclick = () => {
      hooks.toggleSound();
      refresh();
    };
    dock.append(dockApps, el("div", "coto-dock-sep"), status, shellBadge, indicators, volume);
    document.body.append(chrome2, dock);
    const workspaceOf = (w) => w.cotoWorkspace || 1;
    function applyWorkspace() {
      hooks.windows().forEach((w) => {
        if (w.node.classList.toggle("coto-off", active && workspaceOf(w) !== workspace)) w.onMinimize?.();
      });
    }
    function setWorkspace(n) {
      if (n === workspace) return;
      workspace = n;
      hooks.click();
      hooks.hideMenus();
      applyWorkspace();
      const here = hooks.windows().filter((w) => workspaceOf(w) === workspace && !w.min);
      hooks.focus(here.sort((a, b) => +b.node.style.zIndex - +a.node.style.zIndex)[0] || null);
      sync();
    }
    function windowEntries() {
      const here = hooks.windows().filter((w) => workspaceOf(w) === workspace);
      const entries = [];
      if (!here.length) entries.push({ label: "(no open windows)", disabled: true });
      here.forEach((w) => entries.push({
        label: w.title + (w.min ? "  \xB7  minimized" : ""),
        action: () => {
          if (w.min) w.restore();
          else hooks.focus(w);
        }
      }));
      entries.push("-");
      entries.push({ label: "Minimize all", disabled: !here.some((w) => !w.min), action: () => here.forEach((w) => {
        if (!w.min) w.minimize();
      }) });
      entries.push({ label: "Restore all", disabled: !here.some((w) => w.min), action: () => here.forEach((w) => {
        if (w.min) w.restore();
      }) });
      return entries;
    }
    function launch(id, kind) {
      hooks.hideMenus();
      if (kind) {
        const here = hooks.windows().filter((w) => w.kind === kind && workspaceOf(w) === workspace);
        const hidden = here.filter((w) => w.min).pop();
        if (hidden) {
          hidden.restore();
          return;
        }
        const front = hooks.activeWindow();
        const other = here.filter((w) => w !== front).pop();
        if (other) {
          hooks.focus(other);
          return;
        }
      }
      hooks.launch(id);
    }
    function uptime() {
      const seconds = Math.max(0, Math.floor((Date.now() - hooks.startedAt) / 1e3));
      return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
    }
    function linkText() {
      if (navigator.onLine === false) return "offline";
      const link = navigator.connection;
      const downlink = link && typeof link.downlink === "number" ? link.downlink : 0;
      if (downlink > 0) return `${downlink >= 10 ? Math.round(downlink) : downlink} Mbps`;
      return "ready";
    }
    function refreshMachine() {
      const memory = navigator.deviceMemory;
      const cores = navigator.hardwareConcurrency;
      systemsPanel.cells[0].value.textContent = memory ? `${memory} GB` : "n/a";
      systemsPanel.cells[1].value.textContent = cores ? `${cores}-core` : "n/a";
      driversPanel.cells[0].key.textContent = String(hooks.moduleCount());
      driversPanel.cells[1].key.textContent = "0";
      networkPanel.cells[1].value.textContent = linkText();
      networkPanel.led.classList.toggle("is-on", navigator.onLine !== false);
      networkPanel.led.classList.toggle("is-warn", navigator.onLine === false);
    }
    function refreshLocks(event) {
      if (typeof event.getModifierState !== "function") return;
      lockLeds.forEach(({ lock, led }) => {
        let on = false;
        try {
          on = event.getModifierState(lock.key);
        } catch {
          on = false;
        }
        led.classList.toggle("is-on", on);
      });
    }
    function sync() {
      const here = hooks.windows().filter((w) => workspaceOf(w) === workspace);
      const open = here.filter((w) => !w.min);
      const full = open.some((w) => w.max);
      chrome2.classList.toggle("is-collapsed", full);
      dock.classList.toggle("is-hidden", full);
      measure();
      statusTasks.textContent = here.length ? `${here.length} active task${here.length === 1 ? "" : "s"}` : "No active tasks";
      const front = hooks.activeWindow();
      statusState.textContent = front && !front.min && workspaceOf(front) === workspace ? front.title : "System Ready";
      appTiles.forEach((tile) => {
        const running = tile.app.kind ? here.some((w) => w.kind === tile.app.kind) : navigator.onLine !== false;
        tile.led.classList.toggle("is-on", running);
        tile.art.src = hooks.appIcon(tile.app.id);
      });
      spaceButtons.forEach((button2, index) => {
        const n = index + 1;
        const used = hooks.windows().some((w) => workspaceOf(w) === n);
        button2.classList.toggle("is-on", n === workspace);
        button2.classList.toggle("is-used", used && n !== workspace);
        button2.setAttribute("aria-pressed", String(n === workspace));
      });
      systemsPanel.led.classList.toggle("is-warn", open.length > 6);
      systemsPanel.led.classList.toggle("is-on", open.length <= 6);
    }
    function refresh() {
      const badge = hooks.shellBadge();
      shellBadge.textContent = badge.short;
      shellBadge.title = badge.title;
      volumeArt.src = hooks.soundEnabled() ? SPEAKER_ON : SPEAKER_OFF;
      volume.title = hooks.soundEnabled() ? "System sounds are on" : "System sounds are off";
      volume.setAttribute("aria-label", volume.title);
      refreshMachine();
      sync();
    }
    function measure() {
      if (!active) {
        root.style.removeProperty("--coto-top");
        root.style.removeProperty("--coto-dock");
        topSize = dockSize = 0;
        return;
      }
      const top = chrome2.offsetHeight;
      const bottom = dock.offsetHeight ? dock.offsetHeight + 22 : 0;
      if (top === topSize && bottom === dockSize) return;
      topSize = top;
      dockSize = bottom;
      root.style.setProperty("--coto-top", top + "px");
      root.style.setProperty("--coto-dock", bottom + "px");
      hooks.relayout();
    }
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => measure());
      observer.observe(chrome2);
      observer.observe(dock);
    }
    window.addEventListener("resize", measure);
    const tick = () => {
      if (!active) return;
      mainPanel.cells[2].value.textContent = uptime();
    };
    window.setInterval(tick, 1e3);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", refreshMachine);
    window.addEventListener("offline", refreshMachine);
    document.addEventListener("keydown", (event) => {
      refreshLocks(event);
    });
    document.addEventListener("keyup", (event) => {
      refreshLocks(event);
    });
    document.addEventListener("pointerdown", (event) => {
      openMenu = null;
      refreshLocks(event);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") openMenu = null;
    });
    return {
      setActive(on) {
        if (active === on) {
          if (on) measure();
          return;
        }
        active = on;
        document.body.classList.toggle("coto-shell", on);
        applyWorkspace();
        measure();
        if (on) {
          refresh();
          tick();
        }
      },
      setClock(clock) {
        const split = /^(.*?)\s*([AP]\.?M\.?)$/i.exec(clock.time);
        clockDigits.textContent = split ? split[1] : clock.time;
        clockSuffix.textContent = split ? split[2].toUpperCase() : "";
        clockDate.textContent = clock.date;
        clockPanel.title = clock.label;
        clockPanel.setAttribute("aria-label", clock.label);
      },
      adopt(win) {
        if (win.cotoWorkspace == null) win.cotoWorkspace = workspace;
        if (active) win.node.classList.toggle("coto-off", workspaceOf(win) !== workspace);
      },
      sync,
      refresh
    };
  }

  // src/storage.ts
  var SEEN_KEY = "minios.onboarding.seen.v2";
  var LEGACY_KEY = "web95.state.v1";
  function extensionStorage() {
    const candidate = globalThis.chrome?.storage?.local;
    return candidate ?? null;
  }
  function readLegacyState() {
    try {
      const raw = localStorage.getItem(LEGACY_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function normalizeState(stored, defaults) {
    if (!stored) return defaults;
    const cotoAccent = stored.coto?.accent;
    return {
      ...defaults,
      ...stored,
      version: 2,
      appearance: stored.appearance === "macos9" || stored.appearance === "oscoto" ? stored.appearance : "win95",
      shell: stored.shell === "powershell" || stored.shell === "dos" || stored.shell === "bash" || stored.shell === "zsh" || stored.shell === "coto" ? stored.shell : defaults.shell,
      timeZone: typeof stored.timeZone === "string" ? stored.timeZone : defaults.timeZone,
      timeFormat: stored.timeFormat === "12" || stored.timeFormat === "24" ? stored.timeFormat : defaults.timeFormat,
      soundEnabled: stored.soundEnabled !== false,
      soundVolume: Number.isFinite(stored.soundVolume) ? Math.max(0, Math.min(100, Number(stored.soundVolume))) : defaults.soundVolume,
      fs: stored.fs ?? defaults.fs,
      notes: stored.notes ?? defaults.notes,
      npp: { ...defaults.npp, ...stored.npp ?? {} },
      iconPos: stored.iconPos ?? {},
      coto: {
        ...defaults.coto,
        ...stored.coto ?? {},
        accent: cotoAccent === "coral" || cotoAccent === "mint" || cotoAccent === "orbit" ? cotoAccent : defaults.coto.accent,
        captures: Array.isArray(stored.coto?.captures) ? stored.coto.captures : defaults.coto.captures
      }
    };
  }
  function createStateStore(createDefaults) {
    const storage = extensionStorage();
    let generation = 0;
    let baseline;
    async function send(action, fields = {}) {
      const response = await chrome.runtime.sendMessage({ type: "desktop", action, ...fields });
      if (!response || response.error) throw Error(response?.error || "Storage unavailable");
      return response;
    }
    return {
      async load() {
        const defaults = createDefaults(), legacy = readLegacyState();
        if (!storage) return normalizeState(legacy, defaults);
        const result = await send("load", { defaults, legacy });
        generation = result.generation;
        baseline = structuredClone(result.state);
        if (result.migrated) localStorage.removeItem(LEGACY_KEY);
        return result.state;
      },
      async save(state) {
        if (!storage) {
          localStorage.setItem(LEGACY_KEY, JSON.stringify(state));
          return;
        }
        const edit = structuredClone(state);
        const { recovered } = await send("save", { generation, base: baseline, edit });
        baseline = edit;
        Object.assign(state.notes, recovered);
        Object.assign(baseline.notes, recovered);
        if (Object.keys(recovered).length) window.dispatchEvent(new Event("minios-recovered"));
      },
      async clear() {
        if (storage) await send("clear");
        try {
          localStorage.removeItem(LEGACY_KEY);
          localStorage.removeItem(`${LEGACY_KEY}.seen`);
        } catch {
        }
      },
      async hasSeenOnboarding() {
        if (storage) {
          const result = await storage.get(SEEN_KEY);
          return result[SEEN_KEY] === true;
        }
        try {
          return localStorage.getItem(`${LEGACY_KEY}.seen`) === "1";
        } catch {
          return true;
        }
      },
      async markOnboardingSeen() {
        if (storage) {
          await storage.set({ [SEEN_KEY]: true });
          return;
        }
        try {
          localStorage.setItem(`${LEGACY_KEY}.seen`, "1");
        } catch {
        }
      }
    };
  }

  // src/main.ts
  async function boot() {
    "use strict";
    const AS_EXT = AS_EXTENSION;
    let cotoShell = null;
    const COTO_RELEASE = { version: "2.2.0", build: "2200A" };
    const LOGO = WINDOWS_LOGO;
    let WALLPAPER_PRESETS = themeFor("win95").wallpapers;
    const SOLID_WALLPAPER_PRESETS = [
      { name: "Classic Teal", color: "#008080" },
      { name: "Steel Blue", color: "#3a6ea5" },
      { name: "Platinum", color: "#5f89b4" },
      { name: "Lavender", color: "#7b78a8" },
      { name: "Black", color: "#000000" },
      { name: "Sage", color: "#7e9c7e" },
      { name: "Sand", color: "#a08050" }
    ];
    let ICONS = themeFor("win95").icons;
    let uid = 0;
    const nid = () => "n" + Date.now().toString(36) + (uid++).toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    const F = (name, children) => ({ id: nid(), type: "folder", name, children });
    const L = (name, url) => ({ id: nid(), type: "link", name, url });
    function defaultFS() {
      return F("C:", [
        F("Daily", [
          L("Gmail", "https://mail.google.com"),
          L("Calendar", "https://calendar.google.com"),
          L("Drive", "https://drive.google.com"),
          L("Proton Mail", "https://mail.proton.me"),
          L("Weather", "https://weather.com"),
          L("Maps", "https://maps.google.com")
        ]),
        F("Dev", [
          L("GitHub", "https://github.com"),
          L("Stack Overflow", "https://stackoverflow.com"),
          L("MDN", "https://developer.mozilla.org"),
          L("npm", "https://www.npmjs.com"),
          L("Regex101", "https://regex101.com"),
          L("CanIUse", "https://caniuse.com"),
          L("Localhost 3000", "http://localhost:3000")
        ]),
        F("AI", [
          L("Claude", "https://claude.ai"),
          L("Claude Code Docs", "https://docs.claude.com/en/docs/claude-code/overview"),
          L("Anthropic Console", "https://console.anthropic.com"),
          L("Hugging Face", "https://huggingface.co")
        ]),
        F("Media", [
          L("YouTube", "https://youtube.com"),
          L("Spotify", "https://open.spotify.com"),
          L("Netflix", "https://netflix.com"),
          L("Twitch", "https://twitch.tv"),
          L("Internet Archive", "https://archive.org")
        ]),
        F("Social", [
          L("Reddit", "https://reddit.com"),
          L("Hacker News", "https://news.ycombinator.com"),
          L("X", "https://x.com"),
          L("Discord", "https://discord.com/app"),
          L("LinkedIn", "https://linkedin.com")
        ]),
        F("News", [
          L("AP News", "https://apnews.com"),
          L("BBC", "https://bbc.com/news"),
          L("Ars Technica", "https://arstechnica.com"),
          L("The Verge", "https://theverge.com")
        ]),
        F("Tools", [
          L("Speedtest", "https://fast.com"),
          L("Translate", "https://translate.google.com"),
          L("Excalidraw", "https://excalidraw.com"),
          L("PDF tools", "https://stirlingpdf.io")
        ])
      ]);
    }
    const ENGINES = {
      duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
      google: { name: "Google", url: "https://www.google.com/search?q=" },
      bing: { name: "Bing", url: "https://www.bing.com/search?q=" },
      brave: { name: "Brave", url: "https://search.brave.com/search?q=" },
      startpage: { name: "Startpage", url: "https://www.startpage.com/sp/search?query=" },
      perplexity: { name: "Perplexity", url: "https://www.perplexity.ai/search?q=" }
    };
    const TIME_ZONES = [
      ["local", "System time zone"],
      ["UTC", "UTC \u2014 Coordinated Universal Time"],
      ["America/New_York", "New York \u2014 Eastern Time"],
      ["America/Chicago", "Chicago \u2014 Central Time"],
      ["America/Denver", "Denver \u2014 Mountain Time"],
      ["America/Phoenix", "Phoenix \u2014 Arizona Time"],
      ["America/Los_Angeles", "Los Angeles \u2014 Pacific Time"],
      ["America/Anchorage", "Anchorage \u2014 Alaska Time"],
      ["Pacific/Honolulu", "Honolulu \u2014 Hawaii Time"],
      ["America/Toronto", "Toronto \u2014 Eastern Time"],
      ["America/Mexico_City", "Mexico City"],
      ["America/Sao_Paulo", "S\xE3o Paulo"],
      ["Europe/London", "London"],
      ["Europe/Paris", "Paris"],
      ["Europe/Berlin", "Berlin"],
      ["Africa/Cairo", "Cairo"],
      ["Africa/Johannesburg", "Johannesburg"],
      ["Asia/Dubai", "Dubai"],
      ["Asia/Kolkata", "New Delhi \u2014 India Time"],
      ["Asia/Singapore", "Singapore"],
      ["Asia/Hong_Kong", "Hong Kong"],
      ["Asia/Tokyo", "Tokyo"],
      ["Asia/Seoul", "Seoul"],
      ["Australia/Sydney", "Sydney"],
      ["Pacific/Auckland", "Auckland"]
    ];
    const SHELLS = {
      dos: { label: "MS-DOS Prompt", short: "DOS", cls: "dos", glyph: "terminal" },
      powershell: { label: "PowerShell", short: "PS", cls: "ps", glyph: "terminal" },
      bash: { label: "Bash", short: "sh", cls: "bash", glyph: "bash" },
      zsh: { label: "Zsh", short: "zsh", cls: "zsh", glyph: "zsh" },
      coto: { label: "Coto Shell (CS)", short: "CS", cls: "coto-shell", glyph: "cotosh" }
    };
    const shellIcon = (shell = state.shell) => ICONS[SHELLS[shell].glyph];
    const defaults = () => ({
      version: 2,
      appearance: "win95",
      shell: "dos",
      engine: "duckduckgo",
      linkTarget: "same",
      // "same" | "new"
      desktopColor: "#008080",
      wallpaper: "",
      // filename beside index.html, a URL, or "" for none
      wallpaperMode: "fit",
      // fit | center | tile | stretch
      wallpaperSize: 45,
      // fit mode: height as a % of the desktop
      wallpaperFade: 100,
      // 0-100, how strongly it shows over the desktop colour
      user: "matt",
      host: "web95",
      timeZone: "local",
      timeFormat: "12",
      showOmni: true,
      showToday: true,
      intro: true,
      crtEffect: false,
      soundEnabled: true,
      soundVolume: 45,
      npp: { name: "Welcome.txt", language: "Plain text", wrap: false, fontSize: 12, text: "Welcome to MiniEditor!\n\nYour work is saved automatically in this browser.\nOpen or drop a text file to edit it, and use Download to keep a copy.\n\nShortcuts: Ctrl+S save \xB7 Ctrl+F find \xB7 Ctrl+H replace \xB7 Ctrl+G go to line\n" },
      notes: { welcome: "MiniOS scratch pad\n==================\n\nThis text is saved in your browser.\n" },
      iconPos: {},
      coto: {
        accent: "orbit",
        sourceName: COTO_SAMPLES.hello.name,
        source: COTO_SAMPLES.hello.source,
        captures: [
          { id: "coto-welcome", text: "Shape one small idea into something useful", done: false, createdAt: Date.now() }
        ]
      },
      fs: defaultFS()
    });
    const stateStore = createStateStore(defaults);
    let state = await stateStore.load();
    let todayVisible = state.showToday;
    let activeTheme = themeFor(state.appearance);
    ICONS = activeTheme.icons;
    WALLPAPER_PRESETS = activeTheme.wallpapers;
    applyThemeIdentity(activeTheme);
    async function wipe() {
      clearTimeout(saveTimer);
      saveTimer = null;
      await stateStore.clear();
      clearNavigator();
      location.reload();
    }
    let saveTimer = null;
    function flushSave() {
      clearTimeout(saveTimer);
      saveTimer = null;
      void stateStore.save(state).catch((error) => {
        storageNotice("Changes could not be saved. Keep this tab open and copy your edits. " + error.message);
      });
    }
    function storageNotice(message) {
      let notice = document.querySelector(".storage-notice");
      if (!notice) {
        notice = el("button", "storage-notice");
        notice.setAttribute("role", "alert");
        notice.onclick = () => notice.remove();
        document.body.append(notice);
      }
      notice.textContent = message + "  \xB7  Dismiss";
    }
    window.addEventListener("minios-recovered", () => storageNotice("Another tab edited the same document. Open Notepad \u2192 File \u2192 Recovered copies for the previous text."));
    function save() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flushSave, 120);
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let soundContext = null;
    let soundsUnlocked = false;
    let suppressSoundsUntil = 0;
    function ensureSoundContext() {
      if (soundContext) return soundContext;
      if (!AudioContextClass) return null;
      try {
        soundContext = new AudioContextClass();
        return soundContext;
      } catch {
        return null;
      }
    }
    function queueTone(context, when2, frequency, endFrequency, duration, type, level) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const volume = Math.max(0, Math.min(1, state.soundVolume / 100));
      const peak = Math.max(1e-4, level * volume);
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(20, frequency), when2);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), when2 + duration);
      gain.gain.setValueAtTime(1e-4, when2);
      gain.gain.exponentialRampToValueAtTime(peak, when2 + Math.min(0.025, duration * 0.18));
      gain.gain.exponentialRampToValueAtTime(1e-4, when2 + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(when2);
      oscillator.stop(when2 + duration + 0.02);
    }
    function renderSystemSound(context, sound) {
      const now = context.currentTime + 8e-3;
      if (sound !== "startup" && now < suppressSoundsUntil) return;
      if (sound === "startup") {
        suppressSoundsUntil = now + 1.2;
        queueTone(context, now, 392, 523, 0.34, "sine", 0.13);
        queueTone(context, now + 0.16, 523, 659, 0.42, "triangle", 0.1);
        queueTone(context, now + 0.36, 659, 784, 0.55, "sine", 0.12);
        queueTone(context, now + 0.54, 784, 1047, 0.64, "triangle", 0.075);
      } else if (sound === "open") {
        queueTone(context, now, 440, 660, 0.11, "triangle", 0.08);
        queueTone(context, now + 0.07, 660, 880, 0.14, "sine", 0.075);
      } else if (sound === "close") {
        queueTone(context, now, 740, 520, 0.1, "triangle", 0.065);
        queueTone(context, now + 0.06, 520, 330, 0.13, "sine", 0.055);
      } else if (sound === "click") {
        queueTone(context, now, 920, 690, 0.035, "square", 0.025);
      } else if (sound === "notify") {
        queueTone(context, now, 660, 660, 0.14, "sine", 0.08);
        queueTone(context, now + 0.12, 990, 990, 0.24, "sine", 0.07);
      } else if (sound === "error") {
        queueTone(context, now, 220, 185, 0.18, "triangle", 0.1);
        queueTone(context, now + 0.17, 185, 147, 0.24, "triangle", 0.085);
      } else if (sound === "shutdown") {
        queueTone(context, now, 659, 523, 0.28, "sine", 0.09);
        queueTone(context, now + 0.18, 523, 392, 0.36, "triangle", 0.08);
        queueTone(context, now + 0.4, 392, 262, 0.5, "sine", 0.07);
      }
    }
    function playSystemSound(sound) {
      if (!state.soundEnabled || state.soundVolume <= 0) return;
      if (!soundContext && navigator.userActivation && !navigator.userActivation.isActive) return;
      const context = ensureSoundContext();
      if (!context) return;
      if (context.state === "suspended") {
        if (navigator.userActivation && !navigator.userActivation.isActive) return;
        void context.resume().then(() => {
          soundsUnlocked = true;
          renderSystemSound(context, sound);
        }).catch(() => {
        });
        return;
      }
      soundsUnlocked = true;
      renderSystemSound(context, sound);
    }
    function unlockSystemSounds() {
      if (soundsUnlocked || !state.soundEnabled) return;
      const context = ensureSoundContext();
      if (!context) return;
      const ready = () => {
        soundsUnlocked = true;
        document.removeEventListener("pointerdown", unlockSystemSounds, true);
        document.removeEventListener("keydown", unlockSystemSounds, true);
      };
      if (context.state === "suspended") void context.resume().then(ready).catch(() => {
      });
      else ready();
    }
    document.addEventListener("pointerdown", unlockSystemSounds, true);
    document.addEventListener("keydown", unlockSystemSounds, true);
    function setAppearance(appearance) {
      if (state.appearance === appearance) return;
      const previousTheme = activeTheme;
      const usedThemeWallpaper = !state.wallpaper && state.desktopColor === "#008080" || previousTheme.wallpapers.some((preset) => preset.src === state.wallpaper);
      state.appearance = appearance;
      activeTheme = themeFor(appearance);
      ICONS = activeTheme.icons;
      WALLPAPER_PRESETS = activeTheme.wallpapers;
      if (usedThemeWallpaper && activeTheme.wallpapers[0]) {
        const preset = activeTheme.wallpapers[0];
        state.wallpaper = appearance === "win95" ? "" : preset.src;
        state.wallpaperMode = preset.mode;
        state.wallpaperSize = preset.size;
        state.desktopColor = preset.color;
      }
      applyThemeIdentity(activeTheme);
      save();
      applyChrome();
      refreshWindowIcons();
      refreshAll();
    }
    let byId = {}, parentOf = {};
    function reindex() {
      byId = {};
      parentOf = {};
      (function walk(n, p) {
        byId[n.id] = n;
        parentOf[n.id] = p;
        if (n.type === "folder") (n.children || []).forEach((c) => walk(c, n));
      })(state.fs, null);
    }
    reindex();
    const isFolder = (n) => !!n && n.type === "folder";
    function pathOf(node) {
      const out = [];
      let n = node;
      while (n) {
        out.unshift(n);
        n = parentOf[n.id];
      }
      return out;
    }
    function pathString(node, style) {
      const p = pathOf(node);
      if (style === "mac") {
        return p.length === 1 ? activeTheme.computerName : activeTheme.computerName + ":" + p.slice(1).map((n) => n.name).join(":");
      }
      if (style === "win") {
        return p.length === 1 ? "C:\\" : "C:\\" + p.slice(1).map((n) => n.name).join("\\");
      }
      if (style === "coto") {
        return "/" + p.slice(1).map((n) => n.name).join("/");
      }
      return p.length === 1 ? "~" : "~/" + p.slice(1).map((n) => n.name).join("/");
    }
    function findChild(folder, name) {
      return (folder.children || []).find((c) => c.name.toLowerCase() === String(name).toLowerCase());
    }
    function uniqueName(folder, base) {
      let name = base, i = 2;
      while (findChild(folder, name)) name = base + " (" + i++ + ")";
      return name;
    }
    function addNode(folder, node) {
      folder.children = folder.children || [];
      node.name = uniqueName(folder, node.name);
      folder.children.push(node);
      reindex();
      save();
      refreshAll();
      return node;
    }
    function removeNode(node) {
      const p = parentOf[node.id];
      if (!p) return false;
      p.children = p.children.filter((c) => c.id !== node.id);
      delete state.iconPos[node.id];
      reindex();
      save();
      refreshAll();
      return true;
    }
    function renameNode(node, name) {
      const p = parentOf[node.id];
      node.name = p ? uniqueName(p, name) : name;
      save();
      refreshAll();
    }
    function moveNode(node, dest) {
      if (!isFolder(dest) || node === dest) return false;
      if (pathOf(dest).some((n) => n.id === node.id)) return false;
      const p = parentOf[node.id];
      if (p) p.children = p.children.filter((c) => c.id !== node.id);
      dest.children = dest.children || [];
      node.name = uniqueName(dest, node.name);
      dest.children.push(node);
      reindex();
      save();
      refreshAll();
      return true;
    }
    function normalizeUrl(u) {
      u = String(u).trim();
      if (!u) return "";
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(u) || /^(mailto|about|chrome|edge|brave|file):/i.test(u)) return u;
      return "https://" + u.replace(/^\/+/, "");
    }
    function looksLikeUrl(s) {
      s = s.trim();
      if (!s || /\s/.test(s)) return /^(https?|file|chrome|edge|brave|about):/i.test(s);
      return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^localhost(:\d+)?(\/|$)/i.test(s) || /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(s);
    }
    const SCHEME = (u) => (String(u).match(/^([a-z][a-z0-9+.-]*):/i) || [, ""])[1].toLowerCase();
    function blockedAddress(url, why) {
      const internal = SCHEME(url) !== "file";
      dialog({
        title: "Cannot open that address",
        msgIcon: ICONS.warn,
        message: (internal ? "Browsers do not let an extension page open " + SCHEME(url) + ": addresses.\n\nCopy it into the address bar yourself:" : `This page cannot open local files unless you allow it.

On the extensions page, open ${activeTheme.shortName}'s details and turn on \u201CAllow access to file URLs\u201D \u2014 or paste this into the address bar:`) + (why ? "\n\n(" + why + ")" : ""),
        fields: [{ key: "url", label: "", value: url }],
        buttons: [{ label: "OK", value: true, primary: true }]
      });
    }
    function go(url) {
      url = normalizeUrl(url);
      if (!url) return;
      const s = SCHEME(url);
      if (AS_EXT && /^(chrome|edge|brave|about|view-source|javascript|chrome-extension|data)$/.test(s) && url !== location.href) {
        blockedAddress(url);
        return;
      }
      if (AS_EXT && s === "file") {
        if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url }, () => {
            const err = chrome.runtime && chrome.runtime.lastError;
            if (err) blockedAddress(url, err.message);
          });
        } else blockedAddress(url);
        return;
      }
      if (state.linkTarget === "new") window.open(url, "_blank", "noopener");
      else window.location.href = url;
    }
    function searchUrl(q) {
      return ENGINES[state.engine].url + encodeURIComponent(q);
    }
    function iconFor(n) {
      return isFolder(n) ? ICONS.folder : ICONS.link;
    }
    function two2(n) {
      return String(n).padStart(2, "0");
    }
    let zTop = 100;
    const wins = [];
    const desktop = $("#desktop");
    function fitWindow(w) {
      const style = w.node.style;
      const dw = desktop.clientWidth, dh = desktop.clientHeight;
      if (!dw || !dh) return;
      const width = w.max ? dw : Math.min(dw, parseFloat(style.width));
      const height = w.max ? dh : Math.min(dh, parseFloat(style.height));
      style.width = width + "px";
      style.height = height + "px";
      style.left = Math.max(0, Math.min(parseFloat(style.left), dw - width)) + "px";
      style.top = Math.max(0, Math.min(parseFloat(style.top), dh - height)) + "px";
      w.onResize?.();
    }
    function focusTop() {
      const top = wins.filter((w) => !w.min && !w.node.classList.contains("coto-off")).sort((a, b) => +b.node.style.zIndex - +a.node.style.zIndex)[0];
      if (active) active.node.classList.add("blur");
      active = null;
      if (top) focusWin(top);
      else syncTasks();
    }
    function makeWindow(opts) {
      const o = Object.assign({ title: "Window", icon: ICONS.computer, w: 640, h: 420, x: null, y: null, kind: "generic" }, opts);
      const w = { id: "w" + uid++, title: o.title, icon: o.icon, kind: o.kind, min: false, max: false, prev: null, api: {} };
      const node = el("div", "win");
      const dw = desktop.clientWidth, dh = desktop.clientHeight;
      const W = Math.min(o.w, dw - 20), H = Math.min(o.h, dh - 20);
      const offset = wins.length % 7 * 22;
      node.style.width = W + "px";
      node.style.height = H + "px";
      node.style.left = (o.x != null ? o.x : Math.max(8, Math.round((dw - W) / 2) - 60 + offset)) + "px";
      node.style.top = (o.y != null ? o.y : Math.max(8, Math.round((dh - H) / 2) - 40 + offset)) + "px";
      const tbar = el("div", "tbar");
      const ti = el("img", "ti");
      ti.src = o.icon;
      ti.alt = "";
      const tt = el("div", "tt", o.title);
      const btns = el("div", "btns");
      const bMin = el("button", null, "_");
      bMin.title = "Minimize";
      const bMax = el("button", null, "\u25A1");
      bMax.title = "Maximize";
      const bCls = el("button", null, "\u2715");
      bCls.title = "Close";
      btns.append(bMin, bMax, bCls);
      tbar.append(ti, tt, btns);
      const body = el("div", "wbody");
      const grip = el("div", "grip");
      node.append(tbar, body, grip);
      desktop.appendChild(node);
      w.node = node;
      w.body = body;
      w.titleEl = tt;
      w.iconEl = ti;
      fitWindow(w);
      node.addEventListener("focusin", (e) => {
        const target = e.target;
        if (body.contains(target)) w.lastControl = target;
        if (active !== w) focusWin(w, false);
      });
      w.setTitle = (t) => {
        w.title = t;
        tt.textContent = t;
        syncTasks();
      };
      w.close = () => {
        playSystemSound("close");
        if (w.onClose) try {
          w.onClose();
        } catch (e) {
        }
        node.remove();
        const i = wins.indexOf(w);
        if (i >= 0) wins.splice(i, 1);
        focusTop();
      };
      w.minimize = () => {
        w.onMinimize?.();
        playSystemSound("click");
        w.min = true;
        node.classList.add("min");
        focusTop();
      };
      w.restore = () => {
        playSystemSound("open");
        focusWin(w);
      };
      w.toggleMax = () => {
        playSystemSound("click");
        if (w.max) {
          w.max = false;
          bMax.textContent = "\u25A1";
          cotoShell?.sync();
          Object.assign(node.style, w.prev);
          fitWindow(w);
        } else {
          w.prev = { left: node.style.left, top: node.style.top, width: node.style.width, height: node.style.height };
          w.max = true;
          bMax.textContent = "\u2750";
          cotoShell?.sync();
          Object.assign(node.style, { left: "0px", top: "0px", width: desktop.clientWidth + "px", height: desktop.clientHeight + "px" });
        }
        if (w.onResize) w.onResize();
      };
      bMin.onclick = (e) => {
        e.stopPropagation();
        w.minimize();
      };
      bMax.onclick = (e) => {
        e.stopPropagation();
        w.toggleMax();
      };
      bCls.onclick = (e) => {
        e.stopPropagation();
        w.close();
      };
      tbar.addEventListener("dblclick", (e) => {
        if (e.target.closest("button") || performance.now() < (w.suppressTitlebarDoubleClickUntil || 0)) return;
        w.toggleMax();
      });
      node.addEventListener("pointerdown", () => focusWin(w, false), true);
      dragify(tbar, node, w);
      resizify(grip, node, w);
      cotoShell?.adopt(w);
      wins.push(w);
      focusWin(w);
      syncTasks();
      playSystemSound("open");
      queueMicrotask(() => {
        body.querySelectorAll(".menubar > span").forEach((item) => {
          item.tabIndex = 0;
          item.setAttribute("role", "button");
          item.setAttribute("aria-haspopup", "menu");
        });
        syncMacMenu();
      });
      return w;
    }
    function focusWin(w, restore = true) {
      if (!w) {
        focusTop();
        return;
      }
      if (w.node.classList.contains("coto-off")) {
        w.cotoWorkspace = void 0;
        cotoShell?.adopt(w);
      }
      const focusControl = () => {
        if (!restore) return;
        if (w.onFocus) w.onFocus();
        else if (w.lastControl?.isConnected) w.lastControl.focus({ preventScroll: true });
      };
      const changed = active !== w || w.min;
      if (!changed) {
        focusControl();
        return;
      }
      wins.forEach((x) => x.node.classList.add("blur"));
      w.node.classList.remove("blur");
      w.node.style.zIndex = String(++zTop);
      w.min = false;
      w.node.classList.remove("min");
      active = w;
      syncTasks();
      focusControl();
    }
    let active = null;
    function trackPointerDrag(event, captureNode, options) {
      if (!event.isPrimary || event.button !== 0) return false;
      event.preventDefault();
      const pointerId = event.pointerId;
      const startX = event.clientX, startY = event.clientY;
      const threshold = Math.max(0, options.threshold ?? 3);
      let dx = 0, dy = 0, frame = 0, activeGesture = true;
      let moved = threshold === 0;
      const render = () => {
        frame = 0;
        if (activeGesture && moved) options.onMove(dx, dy);
      };
      const move = (nextEvent) => {
        if (nextEvent.pointerId !== pointerId || !activeGesture) return;
        const coalesced = nextEvent.getCoalescedEvents?.();
        const sample = coalesced?.length ? coalesced[coalesced.length - 1] : nextEvent;
        const nextDx = sample.clientX - startX, nextDy = sample.clientY - startY;
        if (!moved) {
          if (nextDx * nextDx + nextDy * nextDy < threshold * threshold) return;
          moved = true;
          options.onStart?.();
        }
        dx = nextDx;
        dy = nextDy;
        nextEvent.preventDefault();
        if (!frame) frame = requestAnimationFrame(render);
      };
      const cleanup = () => {
        captureNode.removeEventListener("lostpointercapture", lostCapture);
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", end, true);
        window.removeEventListener("pointercancel", cancel, true);
        window.removeEventListener("mouseup", mouseEnd, true);
      };
      const finish = (cancelled) => {
        if (!activeGesture) return;
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
          if (moved && !cancelled) options.onMove(dx, dy);
        }
        activeGesture = false;
        cleanup();
        try {
          if (captureNode.hasPointerCapture(pointerId)) captureNode.releasePointerCapture(pointerId);
        } catch (e) {
        }
        options.onEnd({ dx, dy, moved, cancelled });
      };
      const end = (nextEvent) => {
        if (nextEvent.pointerId === pointerId) finish(false);
      };
      const cancel = (nextEvent) => {
        if (nextEvent.pointerId === pointerId) finish(true);
      };
      const lostCapture = (nextEvent) => {
        if (nextEvent.pointerId === pointerId) finish(true);
      };
      const mouseEnd = (nextEvent) => {
        if (nextEvent.button === 0) finish(false);
      };
      captureNode.addEventListener("lostpointercapture", lostCapture);
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", end, true);
      window.addEventListener("pointercancel", cancel, true);
      window.addEventListener("mouseup", mouseEnd, true);
      try {
        captureNode.setPointerCapture(pointerId);
      } catch (e) {
      }
      if (moved) options.onStart?.();
      return true;
    }
    function dragify(handle, node, w) {
      handle.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || w.max) return;
        const ox = node.offsetLeft, oy = node.offsetTop;
        const ow = node.offsetWidth, dw = desktop.clientWidth, dh = desktop.clientHeight;
        let dx = 0, dy = 0;
        trackPointerDrag(e, handle, {
          onStart: () => node.classList.add("dragging"),
          onMove: (rawDx, rawDy) => {
            dx = Math.min(Math.max(rawDx, -ox), dw - ow - ox);
            dy = Math.min(Math.max(rawDy, -oy), dh - node.offsetHeight - oy);
            node.style.transform = `translate3d(${dx}px,${dy}px,0)`;
          },
          onEnd: ({ moved, cancelled }) => {
            node.style.transform = "";
            node.classList.remove("dragging");
            if (moved && !cancelled) {
              node.style.left = ox + dx + "px";
              node.style.top = oy + dy + "px";
              w.suppressTitlebarDoubleClickUntil = performance.now() + 300;
            }
          }
        });
      });
    }
    function resizify(grip, node, w) {
      grip.addEventListener("pointerdown", (e) => {
        if (w.max) return;
        e.stopPropagation();
        const ow = node.offsetWidth, oh = node.offsetHeight;
        const maxWidth = Math.max(220, desktop.clientWidth - node.offsetLeft);
        const maxHeight = Math.max(120, desktop.clientHeight - node.offsetTop);
        let width = ow, height = oh;
        trackPointerDrag(e, grip, {
          threshold: 0,
          onStart: () => node.classList.add("resizing"),
          onMove: (dx, dy) => {
            width = Math.min(maxWidth, Math.max(Math.min(240, maxWidth), ow + dx));
            height = Math.min(maxHeight, Math.max(Math.min(140, maxHeight), oh + dy));
            node.style.width = width + "px";
            node.style.height = height + "px";
            if (w.onResize) w.onResize();
          },
          onEnd: ({ cancelled }) => {
            if (cancelled) {
              node.style.width = ow + "px";
              node.style.height = oh + "px";
              if (w.onResize) w.onResize();
            }
            node.classList.remove("resizing");
          }
        });
      });
    }
    function syncMacMenu() {
      const box = $("#mac-menu"), switcher = $("#mac-switch");
      box.replaceChildren();
      if (state.appearance !== "macos9") return;
      const app = active && wins.includes(active) && !active.min ? active : null;
      const appName = { explorer: "Finder", notepad: "Notepad", npp: "MiniEditor", settings: "Control Panels", help: "Help", browser: "Finder" };
      switcher.textContent = (appName[app?.kind] || app?.title.split(" \u2014 ")[0] || "Finder") + " \u25BE";
      switcher.onclick = () => {
        const rect = switcher.getBoundingClientRect();
        menu(rect.left, rect.bottom, [
          { label: "Finder", action: () => openExplorer(state.fs) },
          ...wins.map((w) => ({ label: (app === w ? "\u2713 " : "") + w.title, action: () => w.restore() }))
        ]);
      };
      const local = Array.from(app?.body.querySelectorAll(".menubar > span") || []);
      const folder = explorers.find((x) => x.win === app)?.folder || state.fs;
      const fallback = {
        File: [
          ...!app ? newItemsMenu(folder) : [],
          { label: "Open Macintosh HD", action: () => openExplorer(state.fs) },
          { label: "Find\u2026", action: () => browserView("find") },
          ...app ? [{ label: "Close", action: app.close }] : []
        ],
        Edit: app?.kind === "terminal" ? [{ label: "Clear", action: () => app.body.querySelector(".transcript").replaceChildren() }] : [{ label: "Select All", action: () => document.querySelectorAll(app ? ".win:not(.blur) .item" : "#icons .icon").forEach((n) => n.classList.add("sel")) }],
        View: [
          { label: "MiniOS Today", action: showToday },
          { label: "Windows & Tabs", action: () => browserView("tabs") },
          { label: "Browser Bookmarks", action: () => browserView("bookmarks") },
          ...app ? [{ label: "Zoom Window", action: app.toggleMax }] : []
        ],
        Special: [
          { label: "Hide Window", disabled: !app, action: app?.minimize },
          { label: "Restart MiniOS\u2026", action: restartMiniOS },
          { label: "Shut Down\u2026", action: () => $("#shutdown").classList.add("open") }
        ],
        Help: [{ label: "MiniOS Help", action: openHelp }]
      };
      const editable = !app || ["terminal", "explorer", "notepad", "npp"].includes(app.kind);
      const names = ["File", ...editable ? ["Edit"] : [], "View", ...local.map((s) => s.textContent).filter((n) => !(n in fallback)), "Special", "Help"];
      for (const name of names) {
        const source = local.find((s) => s.textContent === name);
        const b = el("button", null, name);
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = () => {
          const r = b.getBoundingClientRect();
          if (source) {
            source.click();
            ctx.style.left = Math.min(r.left, innerWidth - ctx.offsetWidth - 4) + "px";
            ctx.style.top = r.bottom + "px";
          } else menu(r.left, r.bottom, fallback[name]);
        };
        box.append(b);
      }
    }
    function syncTasks() {
      syncMacMenu();
      const box = $("#tasks");
      box.innerHTML = "";
      wins.forEach((w) => {
        const b = el("button", "task out");
        const i = el("img");
        i.src = w.icon;
        i.alt = "";
        b.append(i, el("span", null, w.title));
        if (active === w && !w.min) b.classList.add("pressed");
        b.onclick = () => {
          active === w && !w.min ? w.minimize() : w.restore();
        };
        box.appendChild(b);
      });
      cotoShell?.sync();
    }
    function dialog(opts) {
      return new Promise((resolve2) => {
        const previous = document.activeElement;
        const wrap = $("#modalwrap"), m = $("#modal");
        m.innerHTML = "";
        const tbar = el("div", "tbar");
        const ti = el("img", "ti");
        ti.src = opts.icon || ICONS.settings;
        ti.alt = "";
        const tt = el("div", "tt", opts.title || activeTheme.shortName);
        const x = el("button", null, "\u2715");
        tbar.append(ti, tt, (() => {
          const d = el("div", "btns");
          d.append(x);
          return d;
        })());
        m.appendChild(tbar);
        const body = el("div", "mbody");
        if (opts.message) {
          const msg = el("div", "msg");
          const im = el("img");
          im.src = opts.msgIcon || ICONS.help;
          im.alt = "";
          msg.append(im, el("div", null, opts.message));
          body.appendChild(msg);
        }
        const inputs = {};
        (opts.fields || []).forEach((f) => {
          const box = el("div", "f");
          if (f.label) box.appendChild(el("label", null, f.label));
          const inp = f.type === "textarea" ? el("textarea") : el("input");
          if (inp instanceof HTMLInputElement) inp.type = "text";
          inp.value = f.value || "";
          inp.spellcheck = false;
          box.appendChild(inp);
          inputs[f.key] = inp;
          body.appendChild(box);
        });
        m.appendChild(body);
        const foot = el("div", "mfoot");
        const buttons = opts.buttons || [{ label: "OK", value: true, primary: true }, { label: "Cancel", value: null }];
        buttons.forEach((b) => {
          const btn = el("button", null, b.label);
          btn.onclick = () => finish(b.value === void 0 ? b.label : b.value);
          foot.appendChild(btn);
        });
        m.appendChild(foot);
        wrap.classList.add("open");
        m.style.zIndex = String(++zTop);
        playSystemSound(opts.sound || (opts.msgIcon === ICONS.warn ? "error" : "notify"));
        const first = Object.values(inputs)[0];
        if (first) {
          first.focus();
          first.select();
        } else foot.querySelector("button").focus();
        function finish(val) {
          playSystemSound("click");
          wrap.classList.remove("open");
          document.removeEventListener("keydown", key, true);
          previous?.focus({ preventScroll: true });
          if (val === null || val === false) {
            resolve2(null);
            return;
          }
          const out = {};
          Object.keys(inputs).forEach((k) => out[k] = inputs[k].value);
          resolve2(Object.keys(inputs).length ? out : val);
        }
        function key(e) {
          if (e.key === "Tab") {
            const controls = Array.from(m.querySelectorAll("input,textarea,button"));
            const i = controls.indexOf(document.activeElement);
            controls[(i + (e.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
            e.preventDefault();
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            finish(null);
          }
          if (e.key === "Enter" && !/^(TEXTAREA|BUTTON)$/.test(e.target.tagName)) {
            e.preventDefault();
            const p = buttons.find((b) => b.primary) || buttons[0];
            finish(p.value === void 0 ? p.label : p.value);
          }
        }
        document.addEventListener("keydown", key, true);
        x.onclick = () => finish(null);
      });
    }
    const say = (message, title) => dialog({ title: title || activeTheme.shortName, message, msgIcon: ICONS.help, buttons: [{ label: "OK", value: true, primary: true }] });
    const ask = (message, title) => dialog({
      title: title || "Confirm",
      message,
      msgIcon: ICONS.warn,
      buttons: [{ label: "Yes", value: true, primary: true }, { label: "No", value: null }]
    }).then((r) => !!r);
    const ctx = $("#ctx");
    let returnTo;
    function focusMenu(container) {
      returnTo = document.activeElement;
      container.setAttribute("role", "menu");
      for (const row of container.querySelectorAll(".mi")) {
        row.tabIndex = -1;
        row.setAttribute("role", "menuitem");
        if (row.classList.contains("disabled")) row.setAttribute("aria-disabled", "true");
      }
      container.querySelector(".mi:not(.disabled)")?.focus({ preventScroll: true });
    }
    function placeSubmenu(row, sub) {
      const rect = row.getBoundingClientRect();
      const left = rect.right + sub.offsetWidth <= innerWidth ? rect.right - 2 : Math.max(0, rect.left - sub.offsetWidth + 2);
      sub.style.left = left + "px";
      sub.style.top = Math.max(0, Math.min(rect.top - 2, innerHeight - sub.offsetHeight - 4)) + "px";
    }
    document.addEventListener("keydown", (e) => {
      const target = e.target;
      if (target.matches(".menubar > span") && ["Enter", " ", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        target.click();
        return;
      }
      const row = target.closest(".mi");
      if (!row || !row.closest("#startmenu.open,#ctx.open")) return;
      const list = row.parentElement;
      const rows = Array.from(list.querySelectorAll(":scope > .mi:not(.disabled)"));
      const i = rows.indexOf(row);
      const sub = row.querySelector(":scope > .submenu");
      const parent = list.closest(".mi");
      if (e.key === "Tab") {
        hideMenus();
        return;
      }
      if (!["Enter", " ", "Escape", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "ArrowLeft") {
        if (parent) {
          list.classList.remove("open");
          parent.focus();
        } else {
          hideMenus();
          returnTo?.focus({ preventScroll: true });
        }
      } else if (["Enter", " ", "ArrowRight"].includes(e.key)) {
        if (sub) {
          sub.classList.add("open");
          placeSubmenu(row, sub);
          sub.querySelector(".mi")?.focus();
        } else if (e.key !== "ArrowRight") row.click();
      } else {
        const next = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
        rows[next]?.focus();
      }
    }, true);
    function menu(x, y, items) {
      ctx.innerHTML = "";
      items.forEach((it) => {
        if (it === "-") {
          ctx.appendChild(el("div", "mdiv"));
          return;
        }
        const m = el("div", "mi" + (it.disabled ? " disabled" : ""));
        m.appendChild(el("span", null, it.label));
        if (!it.disabled) m.onclick = () => {
          playSystemSound("click");
          hideMenus();
          it.action && it.action();
        };
        ctx.appendChild(m);
      });
      ctx.classList.add("open");
      focusMenu(ctx);
      const w = ctx.offsetWidth, h = ctx.offsetHeight;
      ctx.style.left = Math.min(x, window.innerWidth - w - 4) + "px";
      ctx.style.top = Math.min(y, window.innerHeight - h - 4) + "px";
    }
    function hideMenus() {
      ctx.classList.remove("open");
      $("#startmenu").classList.remove("open");
      $("#start").classList.remove("pressed");
      document.querySelectorAll(".submenu.open").forEach((s) => s.classList.remove("open"));
    }
    document.addEventListener("pointerdown", (e) => {
      const target = e.target;
      if (!ctx.contains(target) && !$("#startmenu").contains(target) && !$("#start").contains(target)) hideMenus();
    });
    document.addEventListener("contextmenu", (e) => e.preventDefault());
    function openNode(n) {
      if (isFolder(n)) openExplorer(n);
      else {
        playSystemSound("open");
        go(n.url);
      }
    }
    function nodeMenu(n, x, y, ctxFolder) {
      const items = [
        { label: "Open", action: () => openNode(n) },
        { label: "Open in new tab", disabled: isFolder(n), action: () => window.open(normalizeUrl(n.url), "_blank", "noopener") },
        "-",
        { label: "Rename\u2026", action: async () => {
          const r = await dialog({ title: "Rename", fields: [{ key: "name", label: "New name:", value: n.name }] });
          if (r && r.name.trim()) renameNode(n, r.name.trim());
        } },
        { label: "Move to\u2026", action: () => moveDialog(n) },
        { label: "Delete", action: async () => {
          if (await ask("Are you sure you want to delete '" + n.name + "'?", "Confirm Delete")) removeNode(n);
        } },
        "-",
        { label: "Properties\u2026", action: () => propsDialog(n) }
      ];
      menu(x, y, items);
    }
    function newItemsMenu(folder) {
      return [
        { label: "New Folder", action: async () => {
          const r = await dialog({ title: "New Folder", fields: [{ key: "name", label: "Folder name:", value: "New Folder" }] });
          if (r && r.name.trim()) addNode(folder, F(r.name.trim(), []));
        } },
        { label: "New Shortcut\u2026", action: async () => {
          const r = await dialog({ title: "New Shortcut", fields: [
            { key: "name", label: "Name:", value: "" },
            { key: "url", label: "Address (URL):", value: "https://" }
          ] });
          if (r && r.url.trim() && r.url.trim() !== "https://") {
            const url = normalizeUrl(r.url);
            let name = r.name.trim();
            if (!name) {
              try {
                name = new URL(url).hostname.replace(/^www\./, "");
              } catch (e) {
                name = "Shortcut";
              }
            }
            addNode(folder, L(name, url));
          }
        } }
      ];
    }
    async function propsDialog(n) {
      if (isFolder(n)) {
        const count = (n.children || []).length;
        await say(n.name + "\n\nType: " + activeTheme.objects.folder + "\nLocation: " + pathString(n, activeTheme.pathStyle) + "\nContains: " + count + " item(s)", n.name + " Properties");
      } else {
        const r = await dialog({ title: n.name + " Properties", fields: [
          { key: "name", label: "Name:", value: n.name },
          { key: "url", label: "Target address:", value: n.url }
        ] });
        if (r) {
          if (r.name.trim()) renameNode(n, r.name.trim());
          if (r.url.trim()) {
            n.url = normalizeUrl(r.url);
            save();
            refreshAll();
          }
        }
      }
    }
    async function moveDialog(n) {
      const folders = [];
      (function walk(f) {
        folders.push(f);
        (f.children || []).filter(isFolder).forEach(walk);
      })(state.fs);
      const opts = folders.filter((f) => f !== n && !pathOf(f).some((p) => p.id === n.id));
      const list = opts.map((f) => pathString(f, activeTheme.pathStyle)).join("\n");
      const r = await dialog({
        title: "Move '" + n.name + "'",
        message: "Type the destination path:\n\nAvailable:\n" + list,
        fields: [{ key: "dest", label: "Destination:", value: pathString(state.fs, activeTheme.pathStyle) }]
      });
      if (!r) return;
      const dest = resolve(r.dest, state.fs);
      if (!dest || !isFolder(dest)) {
        say("Cannot find folder: " + r.dest, "Move");
        return;
      }
      if (!moveNode(n, dest)) say("That move isn't possible.", "Move");
    }
    const navigatorIcon = "assets/navigator.svg";
    function openNavigator() {
      const existing = wins.find((w2) => w2.kind === "navigator");
      if (existing) {
        focusWin(existing);
        return;
      }
      const w = makeWindow({ title: "Mini Navigator", icon: navigatorIcon, kind: "navigator", w: 842, h: 554 });
      const browser = mountNavigator(w.body, () => state.fs, ICONS.folder);
      w.onClose = browser.close;
      w.onMinimize = browser.dismiss;
    }
    const SYSTEM_ICONS = [
      { id: "sys:computer", name: () => activeTheme.computerName, icon: () => ICONS.computer, action: () => openExplorer(state.fs) },
      { id: "sys:navigator", name: "Mini Navigator", icon: navigatorIcon, action: openNavigator },
      { id: "sys:term", name: () => SHELLS[state.shell].label, icon: () => shellIcon(), action: () => openTerminal() },
      { id: "sys:notepad", name: "Notepad", icon: () => ICONS.notepad, action: () => openNotepad("welcome") },
      { id: "sys:npp", name: "MiniEditor", icon: () => ICONS.npp, action: () => openMiniEditor() },
      { id: "sys:settings", name: () => activeTheme.menu.settings, icon: () => ICONS.settings, action: () => openSettings() },
      { id: "sys:help", name: "Read Me", icon: () => ICONS.help, action: () => openHelp() }
    ];
    function freeSlots(count) {
      const pad = 12, cw = 84, ch = 84, iw = 76, ih = 70;
      const maxY = Math.max(pad, desktop.clientHeight - ih - 6);
      const maxCol = Math.max(1, Math.floor((desktop.clientWidth - pad) / cw));
      let o = null;
      if (state.showOmni) {
        const r = $("#omni").getBoundingClientRect();
        if (r.width) o = { left: r.left - 8, top: r.top - 8, right: r.right + 8, bottom: r.bottom + 8 };
      }
      const out = [];
      for (let col = 0; col < maxCol + 4 && out.length < count; col++) {
        const x = pad + col * cw;
        for (let y = pad; y <= maxY && out.length < count; y += ch) {
          if (o && !(x + iw < o.left || x > o.right || y + ih < o.top || y > o.bottom)) continue;
          out.push({ x, y });
        }
      }
      while (out.length < count) out.push({ x: pad, y: pad });
      return out;
    }
    function clampDesktopPoint(x, y, width, height) {
      const safeX = Number.isFinite(x) ? Math.round(x) : 0;
      const safeY = Number.isFinite(y) ? Math.round(y) : 0;
      return {
        x: Math.max(0, Math.min(safeX, Math.max(0, desktop.clientWidth - width))),
        y: Math.max(0, Math.min(safeY, Math.max(0, desktop.clientHeight - height)))
      };
    }
    function renderIcons() {
      const box = $("#icons");
      box.innerHTML = "";
      const entries = [];
      SYSTEM_ICONS.filter((s) => state.appearance !== "macos9" || s.id !== "sys:term").forEach((s) => entries.push({ key: s.id, name: typeof s.name === "function" ? s.name() : s.name, icon: typeof s.icon === "function" ? s.icon() : s.icon, sys: s }));
      (state.fs.children || []).forEach((n) => entries.push({ key: n.id, name: n.name, icon: iconFor(n), node: n }));
      const auto = freeSlots(entries.filter((e) => !state.iconPos[e.key]).length);
      let ai = 0;
      entries.forEach((e) => {
        const d = el("div", "icon");
        const macDisk = state.appearance === "macos9" && e.key === "sys:computer";
        const positionKey = macDisk ? "mac:computer" : e.key;
        const pos = state.iconPos[positionKey] || (macDisk ? { x: desktop.clientWidth - 94, y: 10 } : auto[ai++]);
        const img = el("img", "glyph");
        img.src = e.icon;
        img.alt = "";
        d.append(img, el("div", "label", e.name));
        d.tabIndex = 0;
        d.setAttribute("role", "button");
        d.setAttribute("aria-label", e.name);
        box.appendChild(d);
        const initial = clampDesktopPoint(pos.x, pos.y, d.offsetWidth, d.offsetHeight);
        d.style.left = initial.x + "px";
        d.style.top = initial.y + "px";
        let suppressOpenUntil = 0;
        const open = () => {
          if (performance.now() < suppressOpenUntil) return;
          e.sys ? e.sys.action() : openNode(e.node);
        };
        d.addEventListener("dblclick", open);
        d.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") open();
        });
        d.addEventListener("pointerdown", (ev) => {
          document.querySelectorAll("#icons .icon.sel").forEach((x) => x.classList.remove("sel"));
          d.classList.add("sel");
          d.focus();
          const ox = d.offsetLeft, oy = d.offsetTop;
          const iconWidth = d.offsetWidth, iconHeight = d.offsetHeight;
          const desktopWidth = desktop.clientWidth, desktopHeight = desktop.clientHeight;
          let dx = 0, dy = 0;
          trackPointerDrag(ev, d, {
            onStart: () => {
              d.classList.add("dragging");
              d.setAttribute("aria-grabbed", "true");
            },
            onMove: (rawDx, rawDy) => {
              dx = Math.max(-ox, Math.min(rawDx, desktopWidth - iconWidth - ox));
              dy = Math.max(-oy, Math.min(rawDy, desktopHeight - iconHeight - oy));
              d.style.transform = `translate3d(${dx}px,${dy}px,0)`;
            },
            onEnd: ({ moved, cancelled }) => {
              d.style.transform = "";
              d.classList.remove("dragging");
              d.removeAttribute("aria-grabbed");
              if (moved) suppressOpenUntil = performance.now() + 350;
              if (moved && !cancelled) {
                const finalPos = { x: ox + dx, y: oy + dy };
                d.style.left = finalPos.x + "px";
                d.style.top = finalPos.y + "px";
                state.iconPos[positionKey] = finalPos;
                save();
              }
            }
          });
        });
        d.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (e.node) nodeMenu(e.node, ev.clientX, ev.clientY);
          else menu(ev.clientX, ev.clientY, [{ label: "Open", action: () => e.sys.action() }]);
        });
      });
    }
    desktop.addEventListener("contextmenu", (e) => {
      const target = e.target;
      if (target.closest(".win") || target.closest("#omni") || target.closest("#today")) return;
      e.preventDefault();
      menu(e.clientX, e.clientY, [
        ...newItemsMenu(state.fs),
        "-",
        { label: "Line up icons", action: () => {
          state.iconPos = {};
          save();
          renderIcons();
        } },
        { label: "Open Terminal", action: () => openTerminal() },
        { label: state.showOmni ? "Hide search bar" : "Show search bar", action: () => {
          state.showOmni = !state.showOmni;
          save();
          applyChrome();
        } },
        { label: todayVisible ? "Hide MiniOS Today" : "Show MiniOS Today", action: () => {
          todayVisible = !todayVisible;
          applyChrome();
        } },
        { label: state.crtEffect !== false ? "Turn CRT effect off" : "Turn CRT effect on", action: () => {
          state.crtEffect = state.crtEffect === false;
          save();
          applyChrome();
        } },
        "-",
        { label: "Properties\u2026", action: () => openSettings() }
      ]);
    });
    desktop.addEventListener("pointerdown", (e) => {
      if (e.target === desktop || e.target.id === "icons")
        document.querySelectorAll("#icons .icon.sel").forEach((x) => x.classList.remove("sel"));
    });
    const explorers = [];
    function openExplorer(folder) {
      const existing = explorers.find((x) => x.folder === folder);
      if (existing) {
        focusWin(existing.win);
        return existing;
      }
      const winTitle = (f) => f === state.fs ? activeTheme.computerName : f.name;
      const w = makeWindow({ title: winTitle(folder), icon: ICONS.folderOpen, kind: "explorer", w: 600, h: 400 });
      const st = { win: w, folder, history: [folder], hi: 0 };
      explorers.push(st);
      const mb = el("div", "menubar");
      ["File", "Edit", "View", "Help"].forEach((m) => {
        const s = el("span", null, m);
        s.onclick = (ev) => {
          const r = s.getBoundingClientRect();
          if (m === "File") menu(r.left, r.bottom, [...newItemsMenu(st.folder), "-", { label: "Close", action: () => w.close() }]);
          else if (m === "Edit") menu(r.left, r.bottom, [
            { label: "Sort by name", action: () => {
              st.folder.children.sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)) || a.name.localeCompare(b.name));
              save();
              refreshAll();
            } },
            { label: "Select all", action: () => st.pane.querySelectorAll(".item").forEach((i) => i.classList.add("sel")) }
          ]);
          else if (m === "View") menu(r.left, r.bottom, [
            { label: "Refresh", action: () => render() },
            { label: "Open new window", action: () => openExplorer(state.fs) }
          ]);
          else menu(r.left, r.bottom, [{ label: `About ${activeTheme.shortName}`, action: () => openHelp() }]);
        };
        mb.appendChild(s);
      });
      const tb = el("div", "toolbar");
      const bBack = el("button", null, "\u25C0 Back");
      const bFwd = el("button", null, "Forward \u25B6");
      const bUp = el("button");
      bUp.append((() => {
        const i = el("img");
        i.src = ICONS.up;
        i.style.width = "14px";
        i.style.height = "14px";
        return i;
      })());
      bUp.title = "Up one level";
      const addr = el("div", "addr");
      addr.appendChild(el("span", null, "Address:"));
      const addrBox = el("div", "in");
      const addrIcon = el("img");
      addrIcon.src = ICONS.folder;
      addrIcon.style.width = "16px";
      addrIcon.style.height = "16px";
      const addrText = el("span");
      addrText.style.userSelect = "text";
      addrBox.append(addrIcon, addrText);
      addr.appendChild(addrBox);
      tb.append(bBack, bFwd, bUp, el("div", "sep"), addr);
      const pane = el("div", "pane");
      st.pane = pane;
      const status = el("div", "status");
      const s1 = el("div");
      s1.style.flex = "1";
      const s2 = el("div");
      s2.style.flex = "0 0 130px";
      status.append(s1, s2);
      const sources = el("div", "toolbar sources");
      for (const mode of ["tabs", "bookmarks", "find"]) {
        const b = el("button", null, mode === "find" ? "Find\u2026" : labels[mode]);
        b.onclick = () => browserView(mode);
        sources.append(b);
      }
      w.body.append(mb, tb, sources, pane, status);
      function nav(f, push = true) {
        st.folder = f;
        if (push) {
          st.history = st.history.slice(0, st.hi + 1);
          st.history.push(f);
          st.hi = st.history.length - 1;
        }
        w.setTitle(winTitle(f));
        render();
      }
      function render() {
        if (!byId[st.folder.id]) st.folder = state.fs;
        const f = st.folder;
        if (w.title !== winTitle(f)) w.setTitle(winTitle(f));
        addrText.textContent = pathString(f, activeTheme.pathStyle);
        pane.innerHTML = "";
        const kids = (f.children || []).slice().sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)) || a.name.localeCompare(b.name));
        if (!kids.length) pane.appendChild(el("div", "empty", "This folder is empty. Right-click to add a shortcut."));
        kids.forEach((n) => {
          const it = el("div", "item");
          it.draggable = true;
          const img = el("img", "glyph");
          img.src = iconFor(n);
          img.alt = "";
          it.append(img, el("div", "label", n.name));
          it.title = isFolder(n) ? pathString(n, activeTheme.pathStyle) : n.url;
          it.onpointerdown = () => {
            pane.querySelectorAll(".item.sel").forEach((x) => x.classList.remove("sel"));
            it.classList.add("sel");
            s2.textContent = isFolder(n) ? activeTheme.objects.folder : activeTheme.objects.link;
          };
          const open = () => isFolder(n) ? nav(n) : go(n.url);
          it.tabIndex = 0;
          it.setAttribute("role", "button");
          it.ondblclick = open;
          it.onkeydown = (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              open();
              pane.querySelector(".item")?.focus();
            }
            if (e.key === "F10" && e.shiftKey) {
              e.preventDefault();
              const r = it.getBoundingClientRect();
              nodeMenu(n, r.left, r.bottom);
            }
          };
          it.oncontextmenu = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            nodeMenu(n, ev.clientX, ev.clientY);
          };
          it.ondragstart = (ev) => {
            ev.dataTransfer.setData("text/web95-id", n.id);
            ev.dataTransfer.effectAllowed = "move";
          };
          if (isFolder(n)) {
            it.ondragover = (ev) => {
              if (ev.dataTransfer.types.includes("text/web95-id")) {
                ev.preventDefault();
                it.classList.add("sel");
              }
            };
            it.ondragleave = () => it.classList.remove("sel");
            it.ondrop = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              it.classList.remove("sel");
              const src = byId[ev.dataTransfer.getData("text/web95-id")];
              if (src) moveNode(src, n);
            };
          }
          pane.appendChild(it);
        });
        s1.textContent = kids.length + " object(s)";
        s2.textContent = f === state.fs ? activeTheme.computerName : "";
        bBack.disabled = st.hi === 0;
        bFwd.disabled = st.hi >= st.history.length - 1;
        bUp.disabled = !parentOf[f.id];
      }
      pane.oncontextmenu = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        menu(ev.clientX, ev.clientY, [
          ...newItemsMenu(st.folder),
          "-",
          { label: "Refresh", action: render },
          { label: "Properties\u2026", action: () => propsDialog(st.folder) }
        ]);
      };
      pane.ondragover = (ev) => {
        if (ev.dataTransfer.types.includes("text/web95-id")) ev.preventDefault();
      };
      pane.ondrop = (ev) => {
        ev.preventDefault();
        const src = byId[ev.dataTransfer.getData("text/web95-id")];
        if (src && parentOf[src.id] !== st.folder) moveNode(src, st.folder);
      };
      bBack.onclick = () => {
        if (st.hi > 0) {
          st.hi--;
          nav(st.history[st.hi], false);
        }
      };
      bFwd.onclick = () => {
        if (st.hi < st.history.length - 1) {
          st.hi++;
          nav(st.history[st.hi], false);
        }
      };
      bUp.onclick = () => {
        const p = parentOf[st.folder.id];
        if (p) nav(p);
      };
      st.render = render;
      w.onClose = () => {
        const i = explorers.indexOf(st);
        if (i >= 0) explorers.splice(i, 1);
      };
      render();
      return st;
    }
    const COTO_COMPANY = "The Coto Computers, Co";
    const COTO_COPYRIGHT = `\xA9 2026 ${COTO_COMPANY}. All rights reserved.`;
    const COTO_PRODUCT_FAMILY = "Coto Language \xB7 Coto Compiler \xB7 Coto Shell \xB7 OS/Coto \xB7 Coto Ecosystem";
    const COTO_GUIDE_TOPICS = [
      {
        id: "overview",
        category: "Start here",
        title: "Coto quick start",
        summary: "Coto now makes the corporate data contract visible before the creative execution layer: a Markdown data card can hand qualified fields to a typed main function.",
        points: [
          "Begin with # headings and typed - fields, then place --- alone on a line to enter execution mode.",
          "Read structured values by their full path, such as MiniOS_Session.system.",
          "Executable statements end with a semicolon; headings and data fields end at the newline.",
          "FIRE and HOLD are Coto's readable boolean values.",
          "This library labels the MiniOS hosted subset separately from backend-only and roadmap syntax."
        ],
        code: `# Struct: MiniOS_Session
- string system = "MiniOS/Coto"
- bool ready = FIRE
---
func int main() {
  display("Hola from " .. MiniOS_Session.system .. "\\n");
  return 0;
}`,
        commands: ["coto sample hello", "check", "run"],
        keywords: ["beginner", "hello world", "first program", "template"],
        sample: "hello"
      },
      {
        id: "structure",
        category: "Syntax",
        title: "Program structure",
        summary: "Coto accepts either a Markdown-first data card or traditional COBOL division scaffolding before executable statements.",
        points: [
          "Markdown mode is selected only when # is the first non-whitespace source character.",
          "Heading depth creates a record hierarchy; typed bullets become qualified global fields.",
          "A line containing only --- permanently hands the file to normal Coto execution.",
          "Traditional IDENTIFICATION, DATA, and PROCEDURE divisions remain valid scaffolding."
        ],
        code: `# Struct: Order_Ticket
## Customer_Info
- texto name = "Ada"
- entero table_number = 7
---
func int main() {
  display(Order_Ticket.Customer_Info.name .. "\\n");
  return 0;
}`,
        commands: ["coto sample data", "check", "run"],
        keywords: ["markdown", "struct", "heading", "field", "data card", "qualified", "identification division", "procedure division", "main"],
        sample: "data"
      },
      {
        id: "comments",
        category: "Syntax",
        title: "Comments",
        summary: "Use two slashes for a single-line note or slash-star for a block comment. Comments are ignored when Coto checks and runs the program.",
        points: [
          "A // comment continues to the end of its line.",
          "Lua-style -- also starts a line comment when it begins a line or follows whitespace or a semicolon.",
          "A /* block comment */ can span several lines.",
          "Comments are useful for intent, assumptions, and short explanations."
        ],
        code: `// Explain one line.
-- This spelling is valid too.
/* Explain a larger section
   across several lines. */`,
        commands: ["check"],
        keywords: ["comment", "notes", "documentation", "slash", "block"]
      },
      {
        id: "variables",
        category: "Types",
        title: "Variables and types",
        summary: "Declare values with int/entero, string/texto, or bool. Markdown fields use the same types and gain a qualified heading path.",
        points: [
          "int or entero stores checked whole numbers; string or texto stores text; bool stores FIRE or HOLD.",
          "Without an initializer, values start as 0, an empty string, or HOLD.",
          "Names begin with a letter or underscore and can then include numbers.",
          "float exists only in the constrained macOS ARM64 backend and is rejected by the MiniOS executor."
        ],
        code: `entero ideas = 3;
texto system = "MiniOS/Coto";
bool ready = FIRE;
int score;`,
        commands: ["check", "run"],
        keywords: ["declare", "declaration", "int", "integer", "string", "text", "bool", "variable", "default value"]
      },
      {
        id: "booleans",
        category: "Types",
        title: "FIRE and HOLD booleans",
        summary: "Coto writes true as FIRE and false as HOLD, making yes/no state read like an active signal.",
        points: [
          "Use bool when a value has two states.",
          "FIRE means the condition is true; HOLD means it is false.",
          "Boolean formulas can use !, &&, and ||."
        ],
        code: `bool ready = FIRE;
bool paused = HOLD;
bool can_run = ready && !paused;`,
        commands: ["coto sample data", "check", "run"],
        keywords: ["boolean", "true", "false", "fire", "hold", "yes", "no"],
        sample: "data"
      },
      {
        id: "assignment",
        category: "Syntax",
        title: "Assign a new value",
        summary: "Use one equals sign to replace a variable's value after it has been declared.",
        points: [
          "The variable must already exist.",
          "The new value must have the same type as the variable.",
          "Use ==, not =, when you want to compare two values."
        ],
        code: `int score = 10;
score = score + 5;

bool ready = HOLD;
ready = FIRE;`,
        commands: ["check", "run"],
        keywords: ["assignment", "set", "update", "change", "equals"]
      },
      {
        id: "display",
        category: "Functions",
        title: "display / imprimir",
        summary: "display(...), DISPLAY(...), and imprimir(...) write a value to Coto Shell output. Join several values with the double-dot operator.",
        points: [
          "The bilingual aliases IMPRIMIR and imprimir use the same output path.",
          "Output accepts a string, int, bool, or a formula that produces one.",
          "Use \\n inside a string to move output to the next line.",
          "FIRE and HOLD keep their Coto spelling when displayed."
        ],
        code: 'IMPRIMIR("Ideas: " .. ideas .. "\\n");\ndisplay("Ready: " .. ready .. "\\n");',
        commands: ["check", "run", "coto source"],
        keywords: ["print", "write", "output", "console", "newline", "concat", "function", "imprimir", "spanish"],
        sample: "spanglish"
      },
      {
        id: "data-cards",
        category: "Syntax",
        title: "Markdown data cards",
        summary: "A data card turns heading hierarchy into static compiler records and typed leaf bindings before execution begins.",
        points: [
          "The first heading must use one #; child depth may increase only one level at a time.",
          "Fields use - type name with an optional initializer and are newline-terminated.",
          "Use the joined path to read, assign, increment, or decrement a field.",
          "These are static global records, not general struct instances, pointers, or dynamic objects."
        ],
        code: `# Struct: Order_Ticket
## Order_Details
- int item_id = 41
- bool ready = FIRE
---
Order_Ticket.Order_Details.item_id++;`,
        commands: ["coto sample data", "check", "run"],
        keywords: ["markdown", "frontmatter", "struct", "record", "heading", "field", "qualified", "global scope"],
        sample: "data"
      },
      {
        id: "spanglish",
        category: "Syntax",
        title: "Spanglish-Latin aliases",
        summary: "Spanglish-Latin is a bilingual lexical layer over the same Coto tokens, AST, runtime, and native subsets\u2014not a second language or translation service.",
        points: [
          "Use entero, texto, vacuo, functio, dum, si, retornar, imprimir, identificacion, datum, and procedimiento.",
          "The documented aliases are lowercase or ALL UPPERCASE and remain ASCII in v0.",
          "FUNCTIO main() -> VACUO uses the new postfix return form; func int main() remains valid.",
          "The reference compiler supports DUM/SI control flow; MiniOS currently executes the declaration, output, formula, assignment, and return subset."
        ],
        code: `IDENTIFICACION DIVISION.
DATUM DIVISION.
PROCEDIMIENTO DIVISION.
FUNCTIO main() -> VACUO {
  TEXTO status = "Proceso Completo";
  IMPRIMIR(status .. "\\n");
  RETORNAR;
}`,
        commands: ["coto sample spanglish", "check", "run"],
        keywords: ["spanish", "latin", "bilingual", "entero", "texto", "vacuo", "functio", "dum", "si", "retornar", "imprimir"],
        sample: "spanglish"
      },
      {
        id: "makefirst",
        category: "Roadmap",
        title: "makefirst is reserved",
        summary: "makefirst is an OS/Coto FCFS priority concept, not executable Coto v0 source syntax.",
        points: [
          "The reference lexer, AST, and parser do not implement a makefirst statement.",
          "The x86_64 payload exports a reserved assembly stub, but that is not a source keyword, interrupt binding, or handler.",
          "MiniOS Check rejects makefirst instead of building a misleading priority capability."
        ],
        code: "// ROADMAP ONLY: makefirst is intentionally unavailable.",
        commands: ["coto status", "coto targets"],
        keywords: ["priority", "event", "dispatch", "queue", "interrupt", "roadmap", "vm"]
      },
      {
        id: "return",
        category: "Functions",
        title: "return status",
        summary: "return/retornar ends a function. Integer main returns a status code; void/vacuo main may fall through or use a bare return.",
        points: [
          "func int main() and functio entero main() must return a checked whole number.",
          "FUNCTIO main() -> VACUO may use RETORNAR; without a value.",
          "Statements after return are unreachable and produce a warning.",
          "Returning a value from a void/vacuo function is a type error."
        ],
        code: `FUNCTIO main() -> VACUO {
  IMPRIMIR("Done\\n");
  RETORNAR;
}`,
        commands: ["coto sample spanglish", "check", "run"],
        keywords: ["exit", "status", "return code", "main", "function", "retornar", "vacuo", "void"],
        sample: "spanglish"
      },
      {
        id: "arithmetic",
        category: "Formulas",
        title: "Arithmetic formulas",
        summary: "Build checked integer formulas with +, -, *, /, %, unary minus, and parentheses.",
        points: [
          "Multiplication, division, and remainder run before addition and subtraction.",
          "Integer division discards the fractional remainder; division by zero is an error.",
          "Parentheses make the intended order explicit and checked ints reject overflow."
        ],
        code: `int subtotal = price * quantity;
int total = subtotal + tax;
int average = total / quantity;
int remainder = total % quantity;`,
        commands: ["check", "run"],
        keywords: ["math", "formula", "add", "subtract", "multiply", "divide", "modulo", "remainder", "precedence", "parentheses", "plus", "minus"]
      },
      {
        id: "comparisons",
        category: "Formulas",
        title: "Comparison formulas",
        summary: "Comparison operators answer a question with FIRE or HOLD. Use them to compare equality or the order of integer values.",
        points: [
          "== means equal and != means not equal.",
          "<, <=, >, and >= compare checked integers.",
          "A comparison result can be stored in a bool or combined with logical operators."
        ],
        code: `bool exact = score == target;
bool changed = name != "Coto";
bool passing = score >= 70;
bool in_range = score > 0 && score <= 100;`,
        commands: ["check", "run"],
        keywords: ["compare", "comparison", "equal", "not equal", "less", "greater", "range", "formula"]
      },
      {
        id: "logic",
        category: "Formulas",
        title: "Boolean formulas",
        summary: "Combine bool values with ! or not, && or and, and || or or to describe a decision.",
        points: [
          "! and not reverse FIRE and HOLD.",
          "&& and and are FIRE only when both sides are FIRE.",
          "|| and or are FIRE when either side is FIRE; use parentheses when a formula mixes operators."
        ],
        code: `bool can_ship = paid and in_stock;
bool needs_help = not ready or error;
bool allowed = member && (ready || invited);`,
        commands: ["check", "run"],
        keywords: ["logic", "logical", "and", "or", "not", "condition", "formula", "truth table"]
      },
      {
        id: "concatenation",
        category: "Formulas",
        title: "Text concatenation",
        summary: "The double-dot operator (..) joins strings, integers, and booleans into one text value.",
        points: [
          "Unlike arithmetic +, double-dot always produces text.",
          "Join labels and values to make readable output.",
          "Use \\n, \\t, and escaped quotes inside strings when needed."
        ],
        code: `string label = "Score: " .. score;
display(label .. " / Ready: " .. ready .. "\\n");`,
        commands: ["check", "run"],
        keywords: ["string", "text", "join", "concat", "concatenate", "double dot", "formula", "escape", "newline"]
      },
      {
        id: "precedence",
        category: "Formulas",
        title: "Operator precedence",
        summary: "When a formula has several operators, Coto evaluates them in a predictable order. Parentheses are the clearest way to show intent.",
        points: [
          "First: parentheses and unary - or !; then *, /, and %; then + and -.",
          "Next: text join ..; then <, <=, >, >=; then == and !=.",
          "Logical &&/and runs before ||/or. Parentheses remain the clearest way to make mixed formulas explicit."
        ],
        code: `int result = (2 + 3) * 4;
bool valid = result >= 10 && result != 20;
display("Valid: " .. valid .. "\\n");`,
        commands: ["check", "run"],
        keywords: ["order of operations", "operator", "precedence", "pemdas", "formula", "parentheses"]
      },
      {
        id: "workflow",
        category: "Tools",
        title: "Edit, check, run, build",
        summary: "The shortest Coto learning loop is: open the shared file, make one change, validate it, run it, then build a preview when it is clean.",
        points: [
          "edit opens the shared source in MiniEditor.",
          "check reports diagnostics with file, line, and column.",
          "run executes the hosted subset; build writes a local preview manifest."
        ],
        code: `CS> edit
CS> check
CS> run
CS> build`,
        commands: ["edit", "check", "run", "build"],
        keywords: ["compiler", "diagnostics", "shell", "build", "vm", "tools"]
      }
    ];
    function searchCotoGuideTopics(value) {
      const terms = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (!terms.length) return COTO_GUIDE_TOPICS;
      return COTO_GUIDE_TOPICS.filter((topic) => {
        const searchable = [topic.id, topic.category, topic.title, topic.summary, ...topic.points, ...topic.keywords || []].join(" ").toLowerCase();
        return terms.every((term) => searchable.includes(term));
      });
    }
    function findCotoGuideTopic(value) {
      const query = (value || "").trim().toLowerCase();
      if (!query) return COTO_GUIDE_TOPICS[0];
      return COTO_GUIDE_TOPICS.find((topic) => topic.id === query || topic.title.toLowerCase() === query) || searchCotoGuideTopics(query)[0];
    }
    function isCotoEditorDocument(document2) {
      return document2?.language === "Coto" || /\.coto$/i.test(document2?.name || "");
    }
    function cotoDocumentName(name) {
      let clean = (name.trim() || "UNTITLED.coto").replace(/[^A-Za-z0-9._-]/g, "-");
      if (!clean.toLowerCase().endsWith(".coto")) clean += ".coto";
      return clean;
    }
    function cotoOriginLabel(origin) {
      return origin === "minieditor" ? "MiniEditor" : origin === "guide" ? "Coto Standard Library" : "Coto Shell";
    }
    function syncCotoDocument(source, name, origin) {
      const update = { source, name: cotoDocumentName(name), origin };
      const changed = state.coto.source !== update.source || state.coto.sourceName !== update.name;
      state.coto.source = update.source;
      state.coto.sourceName = update.name;
      if (origin !== "minieditor" && isCotoEditorDocument(state.npp)) {
        state.npp.text = update.source;
        state.npp.name = update.name;
        state.npp.language = "Coto";
      }
      save();
      if (changed) wins.forEach((win) => win.api?.syncCotoDocument?.(update));
      return update;
    }
    function openTerminal(shell) {
      const sh = shell || state.shell;
      const conf = SHELLS[sh];
      const w = makeWindow({ title: conf.label, icon: shellIcon(sh), kind: "terminal", w: 700, h: 420 });
      const term = el("div", "term " + conf.cls);
      const scroll = el("div", "scroll");
      const iline = el("div", "inputline");
      const prompt = el("span", "prompt");
      const input = el("span", "cmd");
      input.contentEditable = "plaintext-only";
      input.spellcheck = false;
      input.setAttribute("role", "textbox");
      input.setAttribute("aria-label", "Command");
      const hint = el("span", "suggestion");
      const output = el("div", "transcript");
      const status = el("div", "cs-status");
      iline.append(prompt, input, hint);
      scroll.append(output, status, iline);
      term.append(scroll);
      w.body.appendChild(term);
      const S = { shell: sh, cwd: state.fs, hist: [], hi: 0, term, scroll: output };
      const started = performance.now();
      let duration = "--", draft = "", suggestion = "", busy = false;
      function bottom() {
        scroll.scrollTop = scroll.scrollHeight;
      }
      w.onResize = bottom;
      function setLine(value) {
        input.textContent = value;
        const selection = getSelection();
        selection.selectAllChildren(input);
        selection.collapseToEnd();
        update();
      }
      function meters() {
        if (S.shell !== "coto") return;
        const line = input.textContent.trim();
        const primary = COMMANDS[line.split(/\s/)[0].toLowerCase()]?.primary;
        const tier = ["rm", "reset"].includes(primary) ? "3 \xB7 Delete" : ["mv", "mkdir", "add", "import-browser", "import-html"].includes(primary) ? "2 \xB7 Write" : line.includes("|") ? "1 \xB7 Transform" : !line || ["ls", "cat", "stat", "pwd", "tabs", "help", "env", "ps", "history", "tree"].includes(primary) ? "0 \xB7 Read only" : "--";
        const elapsed = Math.floor((performance.now() - started) / 1e3);
        const sigil = prompt.querySelector(".sigil");
        if (sigil) sigil.textContent = tier.startsWith("3") ? "\u2696" : tier.startsWith("2") ? "\u25C8" : "\u276F";
        status.innerHTML = "<span>Tier " + tier + "</span><span>Object pipeline</span><span>Cmd [\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591] " + (busy ? "\u2026" : "--") + "</span><span>Ctx [\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591\u2591] --</span><span>" + duration + "</span><span>\u23F2 " + elapsed + "s</span>";
      }
      function update() {
        const line = input.textContent;
        suggestion = "";
        if (S.shell === "coto" && line.trim()) {
          suggestion = S.hist.slice().reverse().find((h) => h.startsWith(line) && h !== line) || "";
          const name = line.split(/\s/)[0].toLowerCase();
          if (!suggestion && name && name.length <= 64 && !COMMANDS[name]) {
            const prefix = Object.keys(COMMANDS).find((k) => k.startsWith(name) && available(S, k));
            const candidate = prefix || suggestCorrection(S, name)?.name;
            if (candidate) suggestion = candidate + line.slice(name.length);
          }
        }
        hint.textContent = suggestion.startsWith(line) ? suggestion.slice(line.length) : suggestion ? "  \u2192 " + suggestion : "";
        meters();
        bottom();
      }
      const ticker = window.setInterval(meters, 1e3);
      w.onFocus = () => {
        if (document.activeElement !== input) input.focus({ preventScroll: true });
      };
      term.onclick = (e) => {
        if (e.target !== input && getSelection().isCollapsed) {
          input.focus();
          setLine(input.textContent);
        }
      };
      input.oninput = update;
      input.onpaste = (e) => {
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/[\r\n]+/g, " "));
      };
      function out(html, cls) {
        const d = el("div", "line" + (cls ? " " + cls : ""));
        d.innerHTML = html;
        output.appendChild(d);
        if (cls === "err") S.failed = true;
        scroll.scrollTop = scroll.scrollHeight;
        return d;
      }
      function text(s, cls) {
        return out(esc(s == null ? "" : s), cls);
      }
      S.out = out;
      S.text = text;
      function promptHTML() {
        const p = S.cwd;
        if (S.shell === "dos") return esc(pathString(p, "win")) + "&gt;";
        if (S.shell === "powershell") return `<span class="p2">PS ${esc(pathString(p, "win"))}&gt;</span> `;
        if (S.shell === "bash") return `<span class="p1">${esc(state.user)}@${esc(state.host)}</span>:<span class="p2">${esc(pathString(p, "nix"))}</span>$ `;
        if (S.shell === "coto") return `${S.failed ? '<span class="err">! </span>' : ""}<span class="p3">CS</span> <span class="p2">${esc(pathString(p, "nix"))}</span> <span class="p1 sigil">\u276F</span> `;
        return `<span class="p3">\u279C</span>  <span class="p2">${esc(pathString(p, "nix"))}</span> <span class="p1">\u276F</span> `;
      }
      function refreshPrompt() {
        prompt.innerHTML = promptHTML();
        term.className = "term " + SHELLS[S.shell].cls;
        w.setTitle(SHELLS[S.shell].label + " \u2014 " + pathString(S.cwd, ["powershell", "dos"].includes(S.shell) ? "win" : "nix"));
        w.iconEl.src = shellIcon(S.shell);
        w.icon = shellIcon(S.shell);
        syncTasks();
      }
      S.refreshPrompt = refreshPrompt;
      banner(S);
      refreshPrompt();
      update();
      w.onFocus();
      input.addEventListener("keydown", async (e) => {
        e.stopPropagation();
        if (e.isComposing) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "a") {
          e.preventDefault();
          getSelection().selectAllChildren(input);
          return;
        }
        const line = input.textContent;
        const selection = getSelection();
        if ((e.key === "Home" || e.key === "End") && !e.shiftKey) {
          e.preventDefault();
          selection.selectAllChildren(input);
          if (e.key === "Home") selection.collapseToStart();
          else selection.collapseToEnd();
          return;
        }
        if (e.key === "ArrowRight" && suggestion && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && selection.isCollapsed && (selection.focusNode === input && selection.focusOffset === input.childNodes.length || selection.focusNode === input.lastChild && selection.focusOffset === input.lastChild?.textContent.length)) {
          e.preventDefault();
          setLine(suggestion);
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (busy) return;
          out(prompt.innerHTML + esc(line));
          if (line.trim()) S.hist.push(line);
          S.hi = S.hist.length;
          draft = "";
          S.failed = false;
          busy = true;
          setLine("");
          const start = performance.now();
          try {
            await runCommand(S, line);
          } catch (err) {
            text(String(err), "err");
          }
          busy = false;
          duration = Math.round(performance.now() - start) + "ms";
          refreshPrompt();
          update();
        } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          if (S.hi === S.hist.length) draft = line;
          S.hi = Math.max(0, Math.min(S.hist.length, S.hi + (e.key === "ArrowUp" ? -1 : 1)));
          setLine(S.hist[S.hi] ?? draft);
        } else if (e.key === "Tab") {
          e.preventDefault();
          const buffer = { value: line };
          complete(S, buffer);
          setLine(buffer.value);
        } else if (e.key === "l" && e.ctrlKey) {
          e.preventDefault();
          output.replaceChildren();
        } else if (e.key === "c" && e.ctrlKey && selection.isCollapsed) {
          e.preventDefault();
          out(promptHTML() + esc(line) + '<span class="dim">^C</span>');
          S.hi = S.hist.length;
          setLine("");
        } else if (e.key === "d" && e.ctrlKey && !line) {
          e.preventDefault();
          w.close();
        } else if (e.key === "Escape") {
          hint.textContent = suggestion = "";
        }
      });
      let cotoSyncTimer = 0;
      w.api.syncCotoDocument = (update2) => {
        if (S.shell !== "coto" || update2.origin === "shell") return;
        if (cotoSyncTimer) window.clearTimeout(cotoSyncTimer);
        cotoSyncTimer = window.setTimeout(() => {
          S.out(`<span class="p3">\u21BB ${esc(update2.name)}</span> <span class="dim">synced from ${esc(cotoOriginLabel(update2.origin))}</span>`);
        }, 320);
      };
      w.onClose = () => {
        clearInterval(ticker);
        if (cotoSyncTimer) window.clearTimeout(cotoSyncTimer);
      };
      S.win = w;
      return S;
    }
    function banner(S) {
      if (S.shell === "coto") {
        S.text("Coto Shell (CS)   \xB7   MiniOS objects   \xB7   \u2192 accept   Enter run", "hd");
        S.text("help   list |> count   coto help   tabs", "dim");
      } else if (S.shell === "dos") {
        S.text("MiniOS 95  MS-DOS Prompt");
        S.text("Type DIR to list files or HELP for commands.");
      } else S.text(SHELLS[S.shell].label + "  \xB7  MiniOS");
      S.text("");
    }
    function resolve(spec, cwd) {
      const normalizedSpec = String(spec).trim().replace(/^["']|["']$/g, "");
      if (!normalizedSpec) return cwd;
      let node = cwd;
      let s = normalizedSpec;
      const macRoot = activeTheme.computerName;
      if (s.toLowerCase() === macRoot.toLowerCase() || s.toLowerCase().startsWith(macRoot.toLowerCase() + ":")) {
        node = state.fs;
        s = s.slice(macRoot.length).replace(/^:+/, "");
      } else if (/^([a-z]:)?[\\/]/i.test(s) || s === "~" || s.startsWith("~/") || s.startsWith("~\\")) {
        node = state.fs;
        s = s.replace(/^~/, "").replace(/^[a-z]:/i, "").replace(/^[\\/]+/, "");
      }
      const parts = s.split(/[\\/:]+/).filter((p) => p.length);
      for (const p of parts) {
        if (p === ".") continue;
        if (p === "..") {
          node = parentOf[node.id] || state.fs;
          continue;
        }
        if (!isFolder(node)) return null;
        const kid = findChild(node, p);
        if (!kid) return null;
        node = kid;
      }
      return node;
    }
    function tokenize(line) {
      const out = [];
      let cur = "", q = null;
      for (const ch of line) {
        if (q) {
          if (ch === q) {
            q = null;
          } else cur += ch;
          continue;
        }
        if (ch === '"' || ch === "'") {
          q = ch;
          continue;
        }
        if (/\s/.test(ch)) {
          if (cur) {
            out.push(cur);
            cur = "";
          }
          continue;
        }
        cur += ch;
      }
      if (cur) out.push(cur);
      return out;
    }
    function splitPipeline(line) {
      const stages = [];
      let current = "", quote = "";
      for (const character of line) {
        if (quote) {
          current += character;
          if (character === quote) quote = "";
          continue;
        }
        if (character === '"' || character === "'") {
          quote = character;
          current += character;
          continue;
        }
        if (character === "|") {
          if (current.trim()) stages.push(current.trim());
          current = "";
          continue;
        }
        current += character;
      }
      if (current.trim()) stages.push(current.trim());
      return stages;
    }
    function complete(S, input) {
      const val = input.value;
      const parts = tokenize(val);
      const partial = /\s$/.test(val) ? "" : parts[parts.length - 1] || "";
      if (parts.length <= 1 && !/\s$/.test(val)) {
        const names = Object.keys(COMMANDS).filter((c) => c.startsWith(partial.toLowerCase()) && available(S, c));
        if (names.length === 1) input.value = names[0] + " ";
        else if (names.length > 1) {
          S.out(promptHTMLPlain(S) + esc(val), "dim");
          S.text(names.join("  "));
        }
        return;
      }
      const slash = Math.max(partial.lastIndexOf("/"), partial.lastIndexOf("\\"));
      const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : "";
      const leaf = slash >= 0 ? partial.slice(slash + 1) : partial;
      const base = resolve(dirPart || ".", S.cwd);
      if (!isFolder(base)) return;
      const cands = (base.children || []).map((c) => c.name).filter((n) => n.toLowerCase().startsWith(leaf.toLowerCase()));
      if (cands.length === 1) {
        const done = cands[0] + (isFolder(findChild(base, cands[0])) ? ["powershell", "dos"].includes(S.shell) ? "\\" : "/" : " ");
        const q = /\s/.test(cands[0]) ? '"' : "";
        input.value = val.slice(0, val.length - partial.length) + q + dirPart + done + (q ? '" ' : "");
      } else if (cands.length > 1) {
        S.text(cands.join("   "));
      }
    }
    const promptHTMLPlain = (_S) => "";
    function sortedChildren(folder) {
      return (folder.children || []).slice().sort(
        (a, b) => Number(isFolder(b)) - Number(isFolder(a)) || a.name.localeCompare(b.name)
      );
    }
    function fmtCotoObjects(S, items, folder) {
      if (folder) {
        S.out(`<span class="p3">CS objects</span>  <span class="dir">${esc(pathString(folder, "nix"))}</span>  <span class="dim">${esc(pathString(folder, "win"))}</span>`);
      }
      if (!items.length) {
        S.text("0 objects", "dim");
        return;
      }
      S.out('<span class="hd">Kind      Name                           Value</span>');
      S.out('<span class="hd">----      ----                           -----</span>');
      items.forEach((item) => {
        const kind = isFolder(item) ? "folder" : "link";
        const name = (item.name.length > 30 ? item.name.slice(0, 29) + "\u2026" : item.name).padEnd(31);
        const value = isFolder(item) ? `${item.children.length} object(s)` : item.url;
        S.out(`<span class="p3">${esc(kind.padEnd(10))}</span>` + (isFolder(item) ? `<span class="dir">${esc(name)}</span>` : `<span class="ok">${esc(name)}</span>`) + (isFolder(item) ? `<span class="dim">${esc(value)}</span>` : `<span class="lnk" data-url="${esc(normalizeUrl(item.url))}">${esc(value)}</span>`));
      });
      S.text(`${items.length} object(s)`, "dim");
    }
    function fmtList(S, folder) {
      const kids = sortedChildren(folder);
      if (S.shell === "dos") {
        S.text(" Directory of " + pathString(folder, "win"));
        S.text("");
        for (const n of kids) S.text((isFolder(n) ? "    <DIR>     " : "              ") + n.name);
        const dirs = kids.filter(isFolder).length;
        S.text("        " + (kids.length - dirs) + " File(s)");
        S.text("        " + dirs + " Dir(s)");
        return;
      }
      if (S.shell === "coto") {
        fmtCotoObjects(S, kids, folder);
      } else if (S.shell === "powershell") {
        S.text("");
        S.text("    Directory: " + pathString(folder, "win"));
        S.text("");
        S.text("Mode   Name");
        S.text("----   ----");
        for (const n of kids) {
          if (isFolder(n)) S.text("d----  " + n.name);
          else S.out("l----  " + esc(n.name) + ' -> <span class="lnk" data-url="' + esc(normalizeUrl(n.url)) + '">' + esc(n.url) + "</span>");
        }
        S.text("");
      } else {
        kids.forEach((n) => {
          const name = isFolder(n) ? `<span class="dir">${esc(n.name)}/</span>` : `<span class="ok">${esc(n.name)}</span> <span class="dim">-&gt;</span> <span class="lnk" data-url="${esc(normalizeUrl(n.url))}">${esc(n.url)}</span>`;
          S.out(name);
        });
      }
    }
    function notFound(S, cmd2) {
      playSystemSound("error");
      if (S.shell === "dos") return S.text("Bad command or file name", "err");
      if (S.shell === "powershell")
        S.text(cmd2 + " : The term '" + cmd2 + "' is not recognized as the name of a cmdlet, function, script file, or operable program.", "err");
      else if (S.shell === "bash") S.text("bash: " + cmd2 + ": command not found", "err");
      else if (S.shell === "coto") S.text("cs: command not found: " + cmd2 + " (try 'coto help')", "err");
      else S.text("zsh: command not found: " + cmd2, "err");
    }
    function needArg(S, command) {
      S.text(command + ": missing operand", "err");
    }
    const COMMANDS = {};
    function cmd(names, help, fn, shells) {
      const list = names.split(/\s+/);
      list.forEach((n, i) => COMMANDS[n] = { run: fn, help, primary: list[0], alias: i > 0, shells });
    }
    function available(S, name) {
      const c = Object.hasOwn(COMMANDS, name) && COMMANDS[name];
      if (!c || c.shells && !c.shells.includes(S.shell)) return false;
      if (S.shell === "coto") return true;
      if (name === "list") return false;
      if (["ecosystem", "layout", "coto"].includes(c.primary)) return false;
      if (S.shell === "dos") return "help dir cd chdir type md mkdir del rmdir ren move cls echo date time history ver exit open start tree edit notepad find shell settings theme explorer".split(" ").includes(name);
      if (S.shell === "powershell") return !["man", "xdg-open", "nano", "vi", "vim", "chsh"].includes(name);
      return (!name.includes("-") || name === "xdg-open") && !"gci sl gl gc ri rni cls dir del ren pwsh write-host".split(" ").includes(name);
    }
    const COTO_COMMAND_PAIRS = [
      ["ls", "Get-ChildItem", "list objects"],
      ["cd", "Set-Location", "change location"],
      ["pwd", "Get-Location", "show location"],
      ["cat", "Get-Content", "read a bookmark"],
      ["grep", "Select-String", "filter by text"],
      ["stat", "Get-Item", "inspect an object"],
      ["env", "Get-Variable", "show session values"],
      ["ps", "Get-Process", "show MiniOS windows"],
      ["clear", "Clear-Host", "clear the terminal"]
    ];
    function printCotoVocabulary(S) {
      S.out('<span class="hd">Bash          PowerShell         Coto action</span>');
      S.out('<span class="hd">----          ----------         -----------</span>');
      COTO_COMMAND_PAIRS.forEach(
        ([bash, powerShell, description]) => S.out(`<span class="ok">${esc(bash.padEnd(14))}</span><span class="p2">${esc(powerShell.padEnd(19))}</span>${esc(description)}`)
      );
      S.text("Both names run the same local Coto command.", "dim");
    }
    cmd("help man get-help ?", "Show this list", (S) => {
      S.text("");
      S.out('<span class="hd">' + esc(activeTheme.shortName) + " shell \u2014 " + SHELLS[S.shell].label + "</span>");
      S.text("");
      if (S.shell === "coto") {
        S.text("Bash shortcuts and PowerShell verbs share one command model.", "dim");
        printCotoVocabulary(S);
        S.out('  <span class="p3">Pipeline</span>  ls | Where-Object type=folder | Sort-Object name');
        S.out('  <span class="p3">Pipeline</span>  Get-ChildItem Dev | grep git | head 3');
        S.text("");
      }
      const seen = /* @__PURE__ */ new Set();
      Object.keys(COMMANDS).forEach((k) => {
        const c = COMMANDS[k];
        if (seen.has(c.primary) || !available(S, k)) return;
        seen.add(c.primary);
        const names = Object.keys(COMMANDS).filter((x) => COMMANDS[x].primary === c.primary && available(S, x));
        const display = S.shell === "powershell" ? names.find((x) => x.includes("-")) || k : k;
        const aliases = names.filter((x) => x !== display);
        S.out('  <span class="ok">' + esc(display.padEnd(16)) + "</span>" + esc(c.help) + (aliases.length ? ' <span class="dim">(' + esc(aliases.join(", ")) + ")</span>" : ""));
      });
      S.text("");
      S.out('  <span class="dim">Coto Shell: \u2192 accepts suggestions \xB7 Tab completes names \xB7 \u2191/\u2193 walks history \xB7 Ctrl+L clears</span>');
      S.text("");
    });
    cmd("aliases alias get-alias", "Show Bash and PowerShell command pairs", (S) => printCotoVocabulary(S), ["coto"]);
    cmd("which command get-command", "Resolve a command or alias", (S, args) => {
      const requested = (args[0] || "").toLowerCase();
      if (!requested) {
        printCotoVocabulary(S);
        return;
      }
      const command = Object.hasOwn(COMMANDS, requested) && COMMANDS[requested];
      if (!command || command.shells && !command.shells.includes(S.shell)) {
        S.text(`Get-Command: '${args[0]}' was not found in this shell.`, "err");
        return;
      }
      const aliases = Object.keys(COMMANDS).filter((name) => COMMANDS[name].primary === command.primary && name !== command.primary);
      S.out(`<span class="p3">Command</span>  ${esc(command.primary)}`);
      S.out(`<span class="p3">Aliases</span>  ${esc(aliases.join(", ") || "(none)")}`);
      S.out(`<span class="p3">Action</span>   ${esc(command.help)}`);
    }, ["coto"]);
    cmd("ls dir gci get-childitem l list", "List the current folder", (S, args) => {
      const target = args.filter((a) => !a.startsWith("-"))[0];
      const n = resolve(target || ".", S.cwd);
      if (!n) {
        S.text("Cannot find path '" + target + "' because it does not exist.", "err");
        return;
      }
      if (!isFolder(n)) {
        S.text(n.name + " -> " + n.url);
        return;
      }
      fmtList(S, n);
    });
    cmd("cd chdir set-location sl", "Change folder", (S, args) => {
      const spec = args[0];
      if (!spec) {
        if (!["powershell", "dos"].includes(S.shell)) S.cwd = state.fs;
        else S.text(pathString(S.cwd, "win"));
        return;
      }
      if (spec === "-") {
        S.cwd = S.prevCwd || S.cwd;
        return;
      }
      const n = resolve(spec, S.cwd);
      if (!n) {
        S.text(S.shell === "powershell" ? "Set-Location : Cannot find path '" + spec + "'." : "cd: no such file or directory: " + spec, "err");
        return;
      }
      if (!isFolder(n)) {
        S.text("cd: not a directory: " + spec, "err");
        return;
      }
      S.prevCwd = S.cwd;
      S.cwd = n;
    });
    cmd("pwd get-location gl", "Print current folder", (S) => {
      S.text(pathString(S.cwd, ["powershell", "dos"].includes(S.shell) ? "win" : "nix"));
    });
    cmd("stat inspect get-item gi", "Inspect a folder or bookmark object", (S, args) => {
      const item = resolve(args.join(" ") || ".", S.cwd);
      if (!item) {
        S.text("Get-Item: object not found: " + args.join(" "), "err");
        return;
      }
      const details = [
        ["Name", item.name],
        ["Type", isFolder(item) ? "Folder" : "Bookmark"],
        ["UnixPath", pathString(item, "nix")],
        ["WinPath", pathString(item, "win")],
        [isFolder(item) ? "Children" : "Target", isFolder(item) ? String(item.children.length) : item.url],
        ["Storage", "Local MiniOS state"]
      ];
      details.forEach(([key, value]) => S.out(`<span class="p3">${esc(key.padEnd(10))}</span>${esc(value)}`));
    }, ["coto"]);
    cmd("env printenv get-variable gv", "Show the local Coto session values", (S) => {
      const values = [
        ["SHELL", "coto"],
        ["CS_VERSION", "0.2"],
        ["USER", state.user],
        ["HOST", state.host],
        ["PWD", pathString(S.cwd, "nix")],
        ["MINIOS", activeTheme.shortName],
        ["STORAGE", "local"]
      ];
      S.out('<span class="hd">Name          Value</span>');
      S.out('<span class="hd">----          -----</span>');
      values.forEach(([name, value]) => S.out(`<span class="ok">${esc(name.padEnd(14))}</span>${esc(value)}`));
    }, ["coto"]);
    cmd("ps get-process", "Show MiniOS windows as process objects", (S) => {
      S.out('<span class="hd">Id      State       Kind          Name</span>');
      S.out('<span class="hd">--      -----       ----          ----</span>');
      wins.forEach((win, index) => {
        const id = String(index + 101).padEnd(8);
        const status = (win.min ? "stopped" : "running").padEnd(12);
        const kind = String(win.kind || "window").padEnd(14);
        S.out(`<span class="p3">${esc(id)}</span><span class="ok">${esc(status)}</span>${esc(kind + win.title)}`);
      });
      S.text(`${wins.length} local process object(s)`, "dim");
    }, ["coto"]);
    cmd("open start xdg-open launch", "Open a bookmark or URL", (S, args) => {
      if (!args.length) return needArg(S, "open");
      const raw = args.join(" ");
      const n = resolve(raw, S.cwd);
      if (n && !isFolder(n)) {
        S.out('Opening <span class="lnk">' + esc(n.url) + "</span>\u2026", "ok");
        setTimeout(() => go(n.url), 200);
        return;
      }
      if (n && isFolder(n)) {
        openExplorer(n);
        S.text("Opened folder window: " + n.name, "ok");
        return;
      }
      if (looksLikeUrl(raw)) {
        S.out('Opening <span class="lnk">' + esc(normalizeUrl(raw)) + "</span>\u2026", "ok");
        setTimeout(() => go(raw), 200);
        return;
      }
      S.text("No bookmark or address matched: " + raw, "err");
    });
    cmd("cat type get-content gc", "Show a bookmark's address", (S, args) => {
      if (!args.length) return needArg(S, "cat");
      const n = resolve(args.join(" "), S.cwd);
      if (!n) {
        S.text("No such item: " + args.join(" "), "err");
        return;
      }
      if (isFolder(n)) {
        S.text((S.shell === "powershell" ? "Get-Content : " : "cat: ") + n.name + ": Is a directory", "err");
        return;
      }
      S.out('<span class="lnk" data-url="' + esc(normalizeUrl(n.url)) + '">' + esc(n.url) + "</span>");
    });
    cmd("mkdir md new-folder", "Create a folder", (S, args) => {
      if (!args.length) return needArg(S, "mkdir");
      const name = args.join(" ");
      addNode(isFolder(S.cwd) ? S.cwd : state.fs, F(name, []));
      S.text("Created folder: " + name, "ok");
    });
    cmd("add new mklink touch", "Add a bookmark: add <name> <url>", (S, args) => {
      if (args.length < 1) {
        S.text("usage: add <name> <url>   (or: add <url>)", "warn");
        return;
      }
      let name, url;
      if (args.length === 1) {
        url = normalizeUrl(args[0]);
        try {
          name = new URL(url).hostname.replace(/^www\./, "");
        } catch (e) {
          name = args[0];
        }
      } else {
        url = normalizeUrl(args[args.length - 1]);
        name = args.slice(0, -1).join(" ");
      }
      if (!looksLikeUrl(url)) {
        S.text("That doesn't look like an address: " + url, "err");
        return;
      }
      const n = addNode(S.cwd, L(name, url));
      S.out('Added <span class="ok">' + esc(n.name) + '</span> -> <span class="lnk">' + esc(n.url) + "</span>");
    });
    cmd("rm del remove-item ri rmdir", "Delete a folder or bookmark", (S, args) => {
      const spec = args.filter((a) => !a.startsWith("-")).join(" ");
      if (!spec) return needArg(S, "rm");
      const n = resolve(spec, S.cwd);
      if (!n || n === state.fs) {
        S.text("Cannot remove '" + spec + "'", "err");
        return;
      }
      if (isFolder(n) && (n.children || []).length && !args.some((a) => /^-(r|rf|f|force|recurse)/i.test(a))) {
        S.text("rm: " + n.name + " is not empty (use -r)", "err");
        return;
      }
      if (pathOf(S.cwd).some((p) => p.id === n.id)) S.cwd = parentOf[n.id] || state.fs;
      removeNode(n);
      S.text("Removed " + n.name, "ok");
    });
    cmd("mv move ren rename-item rni", "Rename: mv <old> <new-name>", (S, args) => {
      if (args.length < 2) {
        S.text("usage: mv <name> <new name>", "warn");
        return;
      }
      const n = resolve(args[0], S.cwd);
      if (!n || n === state.fs) {
        S.text("No such item: " + args[0], "err");
        return;
      }
      const rest = args.slice(1).join(" ");
      const dest = resolve(rest, S.cwd);
      if (dest && isFolder(dest) && dest !== n) {
        moveNode(n, dest);
        S.text("Moved " + n.name + " to " + pathString(dest, "win"), "ok");
        return;
      }
      renameNode(n, rest);
      S.text("Renamed to " + n.name, "ok");
    });
    cmd("tree", "Show the whole bookmark tree", (S, args) => {
      const root = resolve(args[0] || ".", S.cwd) || S.cwd;
      S.out('<span class="dir">' + esc(pathString(root, ["powershell", "dos"].includes(S.shell) ? "win" : "nix")) + "</span>");
      (function walk(n, pre) {
        const kids = (n.children || []).slice().sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)) || a.name.localeCompare(b.name));
        kids.forEach((c, i) => {
          const last = i === kids.length - 1;
          S.out('<span class="dim">' + pre + (last ? "\u2514\u2500\u2500 " : "\u251C\u2500\u2500 ") + "</span>" + (isFolder(c) ? '<span class="dir">' + esc(c.name) + "</span>" : esc(c.name)));
          if (isFolder(c)) walk(c, pre + (last ? "    " : "\u2502   "));
        });
      })(root, "");
    });
    cmd("search find s", "Search the web", (S, args) => {
      if (!args.length) {
        S.text("usage: search <words>", "warn");
        return;
      }
      const q = args.join(" ");
      S.out("Searching " + esc(ENGINES[state.engine].name) + ' for "' + esc(q) + '"\u2026', "ok");
      setTimeout(() => go(searchUrl(q)), 200);
    });
    cmd("grep where select-string", "Find bookmarks by name or url", (S, args) => {
      if (!args.length) {
        S.text("usage: grep <text>", "warn");
        return;
      }
      const q = args.join(" ").toLowerCase();
      let hits = 0;
      (function walk(n) {
        (n.children || []).forEach((c) => {
          const hay = (c.name + " " + ("url" in c ? c.url : "")).toLowerCase();
          if (hay.includes(q)) {
            hits++;
            S.out('<span class="dim">' + esc(pathString(parentOf[c.id], S.shell === "powershell" ? "win" : "nix")) + "</span>  " + (isFolder(c) ? '<span class="dir">' + esc(c.name) + "</span>" : esc(c.name) + '  <span class="lnk" data-url="' + esc(normalizeUrl(c.url)) + '">' + esc(c.url) + "</span>"));
          }
          if (isFolder(c)) walk(c);
        });
      })(state.fs);
      if (!hits) S.text("No matches.", "dim");
    });
    cmd("shell chsh set-shell", "Switch shell: shell dos|powershell|bash|zsh|coto", (S, args) => {
      const name = (args[0] || "").toLowerCase();
      const map = { dos: "dos", cmd: "dos", powershell: "powershell", pwsh: "powershell", ps: "powershell", ps1: "powershell", bash: "bash", sh: "bash", zsh: "zsh", coto: "coto", cs: "coto", cotosh: "coto" };
      if (!Object.hasOwn(map, name)) {
        S.text("Available shells: dos, powershell, bash, zsh, coto", "warn");
        S.text("Current: " + SHELLS[S.shell].label, "dim");
        return;
      }
      S.shell = map[name];
      state.shell = S.shell;
      save();
      applyChrome();
      renderIcons();
      S.scroll.innerHTML = "";
      banner(S);
      S.refreshPrompt();
    });
    cmd("clear cls clear-host", "Clear the screen", (S) => {
      S.scroll.innerHTML = "";
    });
    cmd("echo write-output write-host print", "Print text", (S, args) => {
      S.text(args.join(" "));
    });
    cmd("date get-date time", "Show the configured date and time", (S) => {
      S.text(clockLabel(/* @__PURE__ */ new Date()));
    });
    cmd("sound sounds", "System sounds: sound on|off|test|volume <0-100>", (S, args) => {
      const action = (args[0] || "status").toLowerCase();
      if (action === "on") {
        state.soundEnabled = true;
        save();
        playSystemSound("notify");
        S.text(`System sounds on \xB7 volume ${state.soundVolume}%`, "ok");
        return;
      }
      if (action === "off") {
        state.soundEnabled = false;
        save();
        S.text("System sounds off", "dim");
        return;
      }
      if (action === "volume") {
        const requested = Number(args[1]);
        if (!Number.isFinite(requested)) {
          S.text("usage: sound volume <0-100>", "warn");
          return;
        }
        state.soundVolume = Math.max(0, Math.min(100, Math.round(requested)));
        save();
        S.text(`System sound volume ${state.soundVolume}%`, "ok");
        playSystemSound("click");
        return;
      }
      if (action === "test") {
        const requested = (args[1] || "startup").toLowerCase();
        const sounds = ["startup", "open", "close", "click", "notify", "error", "shutdown"];
        if (!sounds.includes(requested)) {
          S.text("Sounds: " + sounds.join(", "), "warn");
          return;
        }
        if (!state.soundEnabled) {
          S.text("System sounds are off. Run: sound on", "warn");
          return;
        }
        playSystemSound(requested);
        S.text(`Playing ${requested} sound`, "dim");
        return;
      }
      S.text(`System sounds ${state.soundEnabled ? "on" : "off"} \xB7 volume ${state.soundVolume}%`);
      S.text("sound on \xB7 sound off \xB7 sound test [name] \xB7 sound volume <0-100>", "dim");
    });
    cmd("whoami", "Who am I", (S) => {
      S.text(S.shell === "powershell" ? state.host + "\\" + state.user : state.user);
    });
    cmd("history h", "Show command history", (S) => {
      S.hist.forEach((h, i) => S.out('<span class="dim">' + String(i + 1).padStart(4) + "</span>  " + esc(h)));
    });
    cmd("notepad nano vi vim", "Open the Markdown notepad", (S, args) => {
      openNotepad(args.length ? args.join(" ") : "welcome");
      S.text("Opening notepad\u2026", "ok");
    });
    cmd("edit minieditor editor npp notepad++ code", "Open MiniEditor or the shared Coto source", (S, args) => {
      const target = (args.join(" ") || "").toLowerCase();
      const openCotoSource = S.shell === "coto" || target === "coto" || target === "source" || target.endsWith(".coto");
      openMiniEditor({ coto: openCotoSource });
      S.text(openCotoSource ? `Opening shared Coto source: ${state.coto.sourceName}` : "Opening MiniEditor\u2026", "ok");
    });
    function printCotoDiagnostics(S, result) {
      if (!result.diagnostics.length) {
        S.text("No diagnostics. Zero Exception check passed.", "ok");
        return;
      }
      result.diagnostics.forEach((item) => {
        const location2 = `${state.coto.sourceName}:${item.line}:${item.column}`;
        S.text(`${location2} ${item.code} ${item.severity}: ${item.message}`, item.severity === "error" ? "err" : "warn");
      });
    }
    function runCotoSource(S, verifyVm = false) {
      const result = compileCoto(state.coto.source);
      printCotoDiagnostics(S, result);
      if (!result.ok) {
        S.text("Coto execution stopped: source did not pass validation.", "err");
        return;
      }
      if (verifyVm) S.text(`VM/Coto preview verified \xB7 ${result.instructions} instruction(s)`, "ok");
      if (result.output) S.text(result.output.replace(/\n$/, ""));
      S.text(`RETURN-CODE ${result.returnCode}`, result.returnCode === 0 ? "dim" : "warn");
    }
    function printCotoGuideIndex(S) {
      S.out('<span class="hd">Coto Standard Library</span> <span class="dim">\u2014 built into MiniEditor + Coto Shell</span>');
      S.text("Look up syntax, types, functions, and formulas, then try the commands against the source open in MiniEditor.", "dim");
      COTO_GUIDE_TOPICS.forEach((topic, index) => {
        const marker = index === (S.cotoGuideIndex ?? 0) ? "\u203A" : " ";
        S.out(`<span class="p3">${marker} ${String(index + 1).padStart(2, "0")}</span>  <span class="ok">${esc(topic.id.padEnd(14))}</span><span class="dim">${esc(topic.category.padEnd(12))}</span>${esc(topic.title)}`);
      });
      S.out('  <span class="hd">guide &lt;topic&gt;</span> read here  \xB7  <span class="hd">guide next</span>  \xB7  <span class="hd">guide open &lt;topic&gt;</span> open beside your code');
      S.text(COTO_COPYRIGHT, "dim");
    }
    function printCotoOwnership(S) {
      S.out('<span class="hd">Coto Product Family</span>');
      S.text(COTO_PRODUCT_FAMILY, "p3");
      S.text(COTO_COPYRIGHT, "dim");
    }
    function printCotoGuideTopic(S, request) {
      const value = (request || "").trim().toLowerCase();
      if (!value || value === "list" || value === "topics") {
        printCotoGuideIndex(S);
        return;
      }
      let index = S.cotoGuideIndex ?? 0;
      if (value === "next") index = (index + 1) % COTO_GUIDE_TOPICS.length;
      else if (value === "prev" || value === "previous") index = (index - 1 + COTO_GUIDE_TOPICS.length) % COTO_GUIDE_TOPICS.length;
      else {
        const topic2 = findCotoGuideTopic(value);
        if (!topic2) {
          S.text(`guide: unknown topic '${value}'`, "err");
          S.text("Topics: " + COTO_GUIDE_TOPICS.map((item) => item.id).join(", "), "dim");
          return;
        }
        index = COTO_GUIDE_TOPICS.indexOf(topic2);
      }
      S.cotoGuideIndex = index;
      const topic = COTO_GUIDE_TOPICS[index];
      S.out(`<span class="dim">CS /guide/${esc(topic.id)} \u203A</span>`);
      S.out(`<span class="hd">${String(index + 1).padStart(2, "0")} \xB7 ${esc(topic.title)}</span> <span class="p3">${esc(topic.category)}</span>`);
      S.text(topic.summary);
      topic.points.forEach((point) => S.out(`  <span class="p3">\u2022</span> ${esc(point)}`));
      if (topic.code) {
        S.out('<span class="dim">\u250C\u2500 example</span>');
        topic.code.split("\n").forEach((line) => S.out(`<span class="dim">\u2502</span> ${esc(line)}`));
        S.out('<span class="dim">\u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500</span>');
      }
      S.out("Try: " + topic.commands.map((command) => `<span class="ok">${esc(command)}</span>`).join("  \xB7  "));
      S.out('<span class="dim">guide next \xB7 guide prev \xB7 guide list \xB7 guide open</span>');
    }
    function cotoCli(S, args) {
      const sub = (args[0] || "help").toLowerCase();
      const rest = args.slice(1);
      if (sub === "help" || sub === "-h" || sub === "--help") {
        S.out('<span class="hd">Coto toolchain \u2014 MiniOS hosted subsystem preview</span>');
        S.text("The reference compiler is a local C11 prototype. This browser preview runs a safe language subset and does not replace its native backends.", "dim");
        [
          ["coto guide [topic]", "read the Coto Standard Library"],
          ["coto open [topic]", "open the library beside MiniEditor"],
          ["coto edit", "open shared source in MiniEditor"],
          ["coto source", "print shared .coto source"],
          ["coto sample [name]", "load hello, data, or spanglish"],
          ["coto check", "parse and validate source"],
          ["coto run", "execute the hosted subset"],
          ["coto build", "build a local VM preview manifest"],
          ["coto vm-check", "verify a VM preview"],
          ["coto vm-run", "verify and execute"],
          ["coto targets", "show reference compiler targets"],
          ["coto status", "show Coto product-family status"],
          ["coto copyright", "show product ownership notice"]
        ].forEach(([command, description]) => S.out(`  <span class="ok">${esc(command.padEnd(23))}</span>${esc(description)}`));
        S.text(COTO_COPYRIGHT, "dim");
        return;
      }
      if (["copyright", "ownership", "legal"].includes(sub)) {
        printCotoOwnership(S);
        return;
      }
      if (["guide", "learn", "tutorial", "library", "reference", "docs"].includes(sub)) {
        if (rest[0]?.toLowerCase() === "open") {
          const topic = findCotoGuideTopic(rest[1]);
          openMiniEditor({ coto: true, guide: true, guideTopic: topic?.id });
          S.text(`Opening Coto Standard Library${topic ? `: ${topic.title}` : ""} in MiniEditor\u2026`, "ok");
        } else printCotoGuideTopic(S, rest[0]);
        return;
      }
      if (["open", "lab", "compiler", "ecosystem", "home"].includes(sub)) {
        const topic = findCotoGuideTopic(rest[0]) || findCotoGuideTopic(sub === "open" ? "overview" : "workflow");
        openMiniEditor({ coto: true, guide: true, guideTopic: topic?.id });
        S.text(`Opening Coto Standard Library${topic ? `: ${topic.title}` : ""} in MiniEditor\u2026`, "ok");
        return;
      }
      if (["edit", "editor", "code"].includes(sub)) {
        openMiniEditor({ coto: true });
        S.text(`Opening ${state.coto.sourceName} in MiniEditor\u2026`, "ok");
        return;
      }
      if (sub === "source") {
        S.text(`${state.coto.sourceName} \u2014 saved locally`, "hd");
        state.coto.source.split("\n").forEach((line, index) => S.out(`<span class="dim">${String(index + 1).padStart(3)}</span>  ${esc(line)}`));
        return;
      }
      if (sub === "sample") {
        const key = (rest[0] || "").toLowerCase();
        if (!key) {
          S.text("Samples: " + Object.entries(COTO_SAMPLES).map(([id, sample2]) => `${id} (${sample2.label})`).join(", "));
          return;
        }
        const sample = COTO_SAMPLES[key];
        if (!sample) {
          S.text("Unknown sample. Choose: " + Object.keys(COTO_SAMPLES).join(", "), "warn");
          return;
        }
        syncCotoDocument(sample.source, sample.name, "shell");
        S.text(`Loaded ${sample.name}. MiniEditor and Coto Shell are now synced.`, "ok");
        return;
      }
      if (sub === "check") {
        const result = compileCoto(state.coto.source);
        printCotoDiagnostics(S, result);
        if (result.ok) S.text(`CHECK OK \xB7 ${result.programId} \xB7 ${result.instructions} instruction(s)`, "ok");
        return;
      }
      if (sub === "run") {
        runCotoSource(S);
        return;
      }
      if (sub === "vm-run") {
        runCotoSource(S, true);
        return;
      }
      if (sub === "build" || sub === "vm-build" || sub === "vm-check") {
        const result = compileCoto(state.coto.source);
        printCotoDiagnostics(S, result);
        const module = buildCotoModule(state.coto.source, result);
        if (!module) {
          S.text("No module written.", "err");
          return;
        }
        S.text(`${sub === "vm-check" ? "VERIFIED" : "BUILT"} ${module.programId}.vmcoto-preview`, "ok");
        S.text(`format       ${module.format}`);
        S.text(`checksum     ${module.checksum}`);
        S.text(`size         ${module.bytes} bytes`);
        S.text(`capabilities ${module.capabilities.join(", ") || "none"}`);
        S.text("Preview manifests are intentionally not wire-compatible with reference VM/Coto modules.", "dim");
        return;
      }
      if (sub === "targets") {
        S.text("Verified reference compiler execution boundaries", "hd");
        COTO_TARGETS.forEach(([target, description]) => S.out(`  <span class="ok">${esc(target.padEnd(20))}</span>${esc(description)}`));
        return;
      }
      if (sub === "status" || sub === "subsystem" || sub === "version" || sub === "--version") {
        S.out('<span class="hd">Coto Product Family / MiniOS Integration</span>');
        S.out('  <span class="ok">Coto Language</span>   v0 \xB7 Markdown data cards \xB7 qualified fields \xB7 Spanglish-Latin aliases');
        S.out('  <span class="ok">Coto Compiler</span>   local C11 reference \xB7 MiniOS hosted syntax/runtime subset active');
        S.out('  <span class="ok">Coto Shell</span>      Bash + PowerShell hybrid \xB7 local object pipeline preview');
        S.out('  <span class="warn">OS/Coto Core</span>    checked ELF64 kernel image \xB7 UEFI loader and boot still unverified');
        S.out('  <span class="ok">Coto Ecosystem</span>  syntax-aware guide \xB7 editor \xB7 check/run preview \xB7 truthful roadmap labels');
        S.out('  <span class="p3">Storage</span>         local browser state \xB7 no account \xB7 no network');
        S.out('  <span class="p3">Layout</span>          type <span class="hd">layout</span> for the OS/Coto directory model and its Warp 4 lineage');
        S.text(COTO_COPYRIGHT, "dim");
        return;
      }
      S.text(`coto: unknown command '${sub}' (try 'coto help')`, "err");
    }
    cmd("coto", "Coto compiler/subsystem: coto help", (S, args) => cotoCli(S, args));
    cmd("ecosystem mini-coto", "Open the Coto Standard Library in MiniEditor", (S) => cotoCli(S, ["open"]));
    cmd("check", "Check the saved Coto source", (S) => cotoCli(S, ["check"]), ["coto"]);
    cmd("run", "Run the saved Coto source", (S) => cotoCli(S, ["run"]), ["coto"]);
    cmd("build", "Build a VM/Coto preview manifest", (S) => cotoCli(S, ["build"]), ["coto"]);
    cmd("source", "Open the shared Coto source in MiniEditor", (S) => cotoCli(S, ["edit"]), ["coto"]);
    cmd("guide learn tutorial library reference docs", "Coto Standard Library: guide [topic|next|prev|open]", (S, args) => args[0]?.toLowerCase() === "open" ? cotoCli(S, ["guide", "open", ...args.slice(1)]) : printCotoGuideTopic(S, args[0]), ["coto"]);
    cmd("samples", "List or load Coto samples", (S, args) => cotoCli(S, ["sample", ...args]), ["coto"]);
    cmd("targets", "Show reference compiler targets", (S) => cotoCli(S, ["targets"]), ["coto"]);
    cmd("subsystem", "Show OS/Coto subsystem status", (S) => cotoCli(S, ["status"]), ["coto"]);
    cmd("copyright ownership", "Show Coto product ownership notice", (S) => cotoCli(S, ["copyright"]), ["coto"]);
    cmd("explorer e", "Open a folder window", (S, args) => {
      const n = resolve(args.join(" ") || ".", S.cwd);
      if (!isFolder(n)) {
        S.text("Not a folder.", "err");
        return;
      }
      openExplorer(n);
    });
    cmd("settings config prefs", "Open settings", (S) => {
      openSettings();
    });
    cmd("appearance theme os", "Switch desktop style: theme win95|macos9|oscoto", (S, args) => {
      const requested = (args[0] || "").toLowerCase();
      const aliases = {
        win95: "win95",
        windows: "win95",
        windows95: "win95",
        mac: "macos9",
        macos: "macos9",
        macos9: "macos9",
        coto: "oscoto",
        oscoto: "oscoto",
        "os/coto": "oscoto",
        os2: "oscoto",
        "os/2": "oscoto"
      };
      const appearance = aliases[requested];
      if (!appearance) {
        S.text("Desktop styles: " + Object.keys(THEMES).join(", "), "warn");
        S.text("Current: " + state.appearance, "dim");
        return;
      }
      setAppearance(appearance);
      S.text("Desktop style set to " + activeTheme.name, "ok");
    });
    const OSCOTO_LAYOUT = [
      ["/System", "Immutable OS core", "read-only; an update swaps the whole image, so nothing rots"],
      ["/Software", "Self-contained bundles", "one folder per app \u2014 drag it in to install, drag it out to remove"],
      ["/Users", "Isolated profiles", "an app writes only to /Users/<you>/Data/<App>, wiped with the app"],
      ["/Drives", "Named hardware mounts", "/Drives/Backup_SSD \u2014 never E:\\, never /run/media/<you>"],
      ["/Config", "Plain-text global settings", "JSON or TOML in one place, instead of a registry or 50 syntaxes"]
    ];
    const OSCOTO_PILLARS = [
      {
        id: "objects",
        title: "Workplace Shell objects",
        from: "Warp 4's object-oriented UI",
        lines: [
          "A bundle in /Software is one object: its methods (code), properties (config) and state (its data sandbox).",
          "Dropping a data object from /Users/<you>/Data onto an app object hands over a capability, not a file path.",
          "The System Broker mediates the exchange, so neither side gains reach it was not given."
        ]
      },
      {
        id: "vm",
        title: "VM/Coto containment",
        from: "Warp 4's preemptive multitasking",
        lines: [
          "Warp preempted CPU time. OS/Coto preempts memory and capability access as well.",
          "An unstable bundle is suspended, restarted or killed inside its own .vmcoto container.",
          "A leak stays in the sandbox \u2014 /System and /Config are never in reach of it."
        ]
      },
      {
        id: "runtime",
        title: "Native Coto runtime",
        from: "Warp 4's integrated JVM",
        lines: [
          "Warp shipped Java as a first-class citizen. OS/Coto ships the Coto Ecosystem as the language of the OS.",
          "C's performance, Lua's small footprint, COBOL's structural rigidity.",
          "The Broker can verify a rigid Coto payload ahead of time, so it can optimise it."
        ]
      },
      {
        id: "fs",
        title: "Bundle-aware storage",
        from: "Warp 4's HPFS",
        lines: [
          "HPFS beat FAT on speed, long names and fragmentation. Same intent, aimed at bundles instead of files.",
          "A write inside a .vmcoto sandbox is atomic, so a power cut cannot leave half an app behind.",
          "Indexing is tuned for whole bundles and data sandboxes, not for a general-purpose tree."
        ]
      }
    ];
    cmd("layout sysroot hier", "OS/Coto design notes: layout [tree|objects|vm|runtime|fs|all]", (S, args) => {
      const gap = () => S.out("&nbsp;");
      const topic = (args[0] || "tree").toLowerCase();
      const showTree = topic === "tree" || topic === "all";
      const pillars = topic === "all" ? OSCOTO_PILLARS : OSCOTO_PILLARS.filter((p) => p.id === topic);
      if (!showTree && !pillars.length) {
        S.text("Topics: tree, " + OSCOTO_PILLARS.map((p) => p.id).join(", ") + ", all", "warn");
        return;
      }
      if (showTree) {
        S.out('<span class="hd">OS/Coto \u2014 unified directory layout</span>');
        S.out('<span class="dir">/</span>');
        OSCOTO_LAYOUT.forEach(([dir, title, note], i) => {
          const last = i === OSCOTO_LAYOUT.length - 1;
          S.out('<span class="dim">' + (last ? "\u2514\u2500\u2500 " : "\u251C\u2500\u2500 ") + '</span><span class="dir">' + esc(dir.slice(1).padEnd(10)) + '</span><span class="ok">' + esc(title.padEnd(28)) + "</span>");
          S.out('<span class="dim">' + (last ? "    " : "\u2502   ") + '</span><span class="dim">' + esc(note) + "</span>");
        });
        gap();
        S.out('<span class="warn">Left out on purpose:</span> the registry, drive letters, /etc /var /sbin, and apps shattered across /usr/bin, /lib and /share.', "dim");
      }
      pillars.forEach((p) => {
        if (showTree || p !== pillars[0]) gap();
        S.out('<span class="hd">' + esc(p.title) + '</span>  <span class="dim">from ' + esc(p.from) + "</span>");
        p.lines.forEach((line) => S.out('  <span class="p3">\xB7</span> ' + esc(line)));
      });
      gap();
      if (showTree && topic !== "all") S.text("More: layout " + OSCOTO_PILLARS.map((p) => p.id).join(" | layout ") + " | layout all", "dim");
      S.text("A design note for the OS/Coto concept \u2014 this desktop only borrows its look. Try: theme oscoto", "dim");
    });
    cmd("engine", "Set search engine: engine google", (S, args) => {
      const k = (args[0] || "").toLowerCase();
      if (!ENGINES[k]) {
        S.text("Engines: " + Object.keys(ENGINES).join(", "), "warn");
        S.text("Current: " + ENGINES[state.engine].name, "dim");
        return;
      }
      state.engine = k;
      save();
      S.text("Search engine set to " + ENGINES[k].name, "ok");
    });
    cmd("wallpaper wall bg", "Set the wallpaper: wallpaper <file|none> [fit|center|tile|stretch]", (S, args) => {
      if (!args.length) {
        S.text("wallpaper : " + (state.wallpaper || "(none)"));
        S.text("mode      : " + state.wallpaperMode + "   size: " + state.wallpaperSize + "%   strength: " + state.wallpaperFade + "%");
        S.out('usage: <span class="hd">wallpaper &lt;file|url|none&gt; [fit|center|tile|stretch] [10-100%]</span>', "dim");
        return;
      }
      const modes = Object.keys(WALL_MODES);
      const mode = args.find((a) => modes.includes(a.toLowerCase()));
      const pct = args.find((a) => /^\d{1,3}%?$/.test(a));
      const rest = args.filter((a) => a !== mode && a !== pct).join(" ").trim();
      if (mode) state.wallpaperMode = mode.toLowerCase();
      if (pct) state.wallpaperSize = Math.max(10, Math.min(100, parseInt(pct, 10)));
      if (rest) {
        if (/^(none|off|clear)$/i.test(rest)) state.wallpaper = "";
        else if (/^(logo|flag|win95|windows)$/i.test(rest)) state.wallpaper = LOGO;
        else state.wallpaper = rest;
      }
      save();
      applyWallpaper();
      S.text("wallpaper: " + (state.wallpaper || "(none)") + "  [" + state.wallpaperMode + "]", "ok");
      if (state.wallpaper && !/^https?:/i.test(state.wallpaper))
        S.text("(the file must sit next to index.html)", "dim");
    });
    cmd("export backup", "Dump your MiniOS data as JSON", (S) => {
      openNotepad("__export__", JSON.stringify({ fs: state.fs, notes: state.notes, npp: state.npp, coto: state.coto }, null, 2), "Export.json");
      S.text("Opened export in notepad \u2014 copy it somewhere safe.", "ok");
    });
    cmd("neofetch winfetch about ver", "System info", (S) => {
      const art = [
        "        ,.=:^!^!t3Z3z.,        ",
        "       :tt:::tt333EE3         ",
        "       Et:::ztt33EEE  @Ee.,   ",
        "      ;tt:::tt333EE7 ;EEEEEEttt",
        "     :Et:::zt333EEQ. $EEEEEttt ",
        "     it::::tt333EEF @EEEEEEttt ",
        '    ;3=*^```"*4EEV :EEEEEEttt  ',
        "    ,.=::::!t=., ` @EEEEEEtttz ",
        '   @EEEEEEEtttz.  "QEEEEEEE"   '
      ];
      const nodes = Object.keys(byId).length;
      const links = Object.values(byId).filter((n) => n.type === "link").length;
      const info = [
        state.user + "@" + state.host,
        "-----------------",
        "OS: " + activeTheme.shortName + " " + (AS_EXT ? "(new tab edition)" : "(file edition)"),
        "Shell: " + SHELLS[S.shell].label,
        "Terminal: web95-term",
        "Engine: " + ENGINES[state.engine].name,
        "Folders: " + (nodes - links - 1),
        "Bookmarks: " + links,
        "Windows open: " + wins.length,
        "Resolution: " + window.innerWidth + "x" + window.innerHeight,
        "Uptime: " + Math.round((Date.now() - BOOT) / 1e3) + "s"
      ];
      const rows = Math.max(art.length, info.length);
      for (let i = 0; i < rows; i++) {
        const a = (art[i] || "").padEnd(32);
        const b = info[i] || "";
        S.out('<span class="p2">' + esc(a) + "</span>" + (i === 0 ? '<span class="p1">' + esc(b) + "</span>" : esc(b)));
      }
    });
    cmd("exit quit logout", "Close this terminal", (S) => {
      S.win.close();
    });
    cmd("reset factory-reset", "Wipe everything and start fresh", async (S) => {
      if (await ask("This erases all your folders, bookmarks and notes. Continue?", `Reset ${activeTheme.shortName}`)) {
        await wipe();
      } else S.text("Cancelled.", "dim");
    });
    function runCotoPipeline(S, raw) {
      const stages = splitPipeline(raw);
      if (stages.length < 2) return false;
      const source = tokenize(stages[0]);
      const sourceName = (source.shift() || "").toLowerCase();
      if (!["ls", "list", "dir", "gci", "get-childitem", "l"].includes(sourceName)) {
        S.text("cs: an object pipeline starts with ls or Get-ChildItem", "err");
        return true;
      }
      const sourceTarget = source.filter((argument) => !argument.startsWith("-"))[0] || ".";
      const folder = resolve(sourceTarget, S.cwd);
      if (!isFolder(folder)) {
        S.text(`Get-ChildItem: '${sourceTarget}' is not a folder.`, "err");
        return true;
      }
      let objects = sortedChildren(folder);
      for (const stage of stages.slice(1)) {
        const parts = tokenize(stage.replace(/^>\s*/, ""));
        const stageName = (parts.shift() || "").toLowerCase();
        const expression = parts.join(" ").trim();
        if (stageName === "filter" && /^(type|name) eq /i.test(expression)) {
          const value = parts.slice(2).join(" ").toLowerCase();
          objects = objects.filter((n) => parts[0].toLowerCase() === "type" ? (isFolder(n) ? ["folder", "dir", "directory"] : ["file", "link"]).includes(value) : n.name.toLowerCase() === value);
          continue;
        }
        if (["grep", "where", "select-string"].includes(stageName)) {
          if (!expression) {
            S.text(`${stageName}: missing filter text`, "err");
            return true;
          }
          const query = expression.toLowerCase();
          objects = objects.filter((item) => (item.name + " " + (isFolder(item) ? "folder" : item.url)).toLowerCase().includes(query));
          continue;
        }
        if (["where-object", "?"].includes(stageName)) {
          if (!expression) {
            S.text("Where-Object: use type=folder, type=link, or name=<text>", "warn");
            return true;
          }
          const typeMatch = expression.match(/(?:type|kind)?\s*(?:=|-eq)?\s*(folder|directory|dir|link|bookmark)\b/i);
          if (typeMatch) {
            const wantsFolder = /^(folder|directory|dir)$/i.test(typeMatch[1]);
            objects = objects.filter((item) => isFolder(item) === wantsFolder);
            continue;
          }
          const nameMatch = expression.match(/name\s*(?:=|~=|-like)?\s*\*?(.+?)\*?$/i);
          const query = (nameMatch?.[1] || expression).toLowerCase();
          objects = objects.filter((item) => item.name.toLowerCase().includes(query));
          continue;
        }
        if (["sort", "sort-object"].includes(stageName)) {
          const property = parts.find((part) => !part.startsWith("-"))?.toLowerCase() || "name";
          const descending = parts.some((part) => /^(?:-r|-descending|--desc)$/i.test(part));
          objects.sort((a, b) => {
            const left = property === "type" || property === "kind" ? isFolder(a) ? "folder" : "link" : a.name;
            const right = property === "type" || property === "kind" ? isFolder(b) ? "folder" : "link" : b.name;
            return left.localeCompare(right) * (descending ? -1 : 1);
          });
          continue;
        }
        if (["take", "head", "first", "select-object"].includes(stageName)) {
          const firstIndex = parts.findIndex((part) => /^-first$/i.test(part));
          const amountText = stageName === "select-object" ? parts[firstIndex + 1] : parts[0];
          const amount = Math.max(0, Math.min(100, parseInt(amountText || "10", 10) || 10));
          objects = objects.slice(0, amount);
          continue;
        }
        if (["count", "wc", "measure", "measure-object"].includes(stageName)) {
          S.out('<span class="p3">Count</span>  ' + objects.length);
          return true;
        }
        S.text(`cs: unsupported pipeline stage '${stageName}'`, "err");
        S.text("Try grep, Select-String, Where-Object, sort, Sort-Object, head, Select-Object -First, or Measure-Object.", "dim");
        return true;
      }
      fmtCotoObjects(S, objects, folder);
      return true;
    }
    const SUGGESTIBLE_COMMANDS = /* @__PURE__ */ new Set([
      "help",
      "aliases",
      "which",
      "ls",
      "cd",
      "pwd",
      "stat",
      "env",
      "ps",
      "open",
      "cat",
      "tree",
      "search",
      "grep",
      "clear",
      "echo",
      "date",
      "sound",
      "whoami",
      "history",
      "notepad",
      "edit",
      "coto",
      "ecosystem",
      "check",
      "run",
      "build",
      "source",
      "guide",
      "samples",
      "targets",
      "subsystem",
      "copyright",
      "explorer",
      "settings",
      "neofetch",
      "export"
    ]);
    function commandEditDistance(left, right) {
      const a = left.toLowerCase(), b = right.toLowerCase();
      const rows = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
      for (let i = 0; i <= a.length; i++) rows[i][0] = i;
      for (let j = 0; j <= b.length; j++) rows[0][j] = j;
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
            rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
        }
      }
      return rows[a.length][b.length];
    }
    function suggestCorrection(S, name) {
      if (name.length < 3 || /[^a-z0-9+?_-]/i.test(name)) return null;
      const bestByPrimary = /* @__PURE__ */ new Map();
      Object.entries(COMMANDS).forEach(([candidate, command]) => {
        if (command.shells && !command.shells.includes(S.shell) || !SUGGESTIBLE_COMMANDS.has(command.primary)) return;
        const distance = commandEditDistance(name, candidate);
        const current = bestByPrimary.get(command.primary);
        if (!current || distance < current.distance) bestByPrimary.set(command.primary, { name: candidate, command, distance });
      });
      const ranked = [...bestByPrimary.values()].sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
      const best = ranked[0];
      const limit = name.length >= 7 ? 2 : 1;
      if (!best || best.distance > limit || ranked[1]?.distance === best.distance) return null;
      return { name: best.name, command: best.command };
    }
    function runCommand(S, line) {
      const raw = S.shell === "dos" ? line.trim().replace(/^cd(?=\.\.|\\)/i, "cd ") : line.trim();
      if (!raw) return;
      if (S.shell === "dos" && /^ver$/i.test(raw)) return S.text("MiniOS 95  MS-DOS Prompt");
      if (S.shell === "coto" && runCotoPipeline(S, raw)) return;
      const parts = tokenize(raw);
      if (!parts.length) return;
      const name = parts[0].toLowerCase();
      const args = parts.slice(1);
      const c = available(S, name) ? COMMANDS[name] : null;
      if (c) return c.run(S, args, raw);
      const direct = resolve(raw, S.cwd);
      if (direct && !isFolder(direct)) return COMMANDS.open.run(S, [raw]);
      if (direct && isFolder(direct)) return COMMANDS.cd.run(S, [raw]);
      if (looksLikeUrl(raw)) return COMMANDS.open.run(S, [raw]);
      notFound(S, parts[0]);
    }
    document.addEventListener("click", (e) => {
      const t = e.target.closest(".term .lnk");
      if (t && t.dataset.url) go(t.dataset.url);
    });
    function safeMarkdownHref(value) {
      const trimmed = value.trim();
      if (trimmed.startsWith("#")) return trimmed;
      try {
        const parsed = new URL(trimmed, location.href);
        return ["http:", "https:", "mailto:"].includes(parsed.protocol) ? trimmed : null;
      } catch {
        return null;
      }
    }
    function renderMarkdownInline(source) {
      const tokens = [];
      const hold = (html) => `\0${tokens.push(html) - 1}\0`;
      let text = source.replace(/`([^`\n]+)`/g, (_match, code) => hold(`<code>${esc(code)}</code>`)).replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_match, label, url) => {
        const href = safeMarkdownHref(url);
        return href ? hold(`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`) : `[${label}](${url})`;
      });
      text = esc(text).replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_\n]+)__/g, "<strong>$1</strong>").replace(/~~([^~\n]+)~~/g, "<del>$1</del>").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|[^_])_([^_\n]+)_(?!_)/g, "$1<em>$2</em>");
      return text.replace(/\u0000(\d+)\u0000/g, (_match, index) => tokens[Number(index)] || "");
    }
    function renderMarkdown(source) {
      const output = [];
      const lines = source.replace(/\r\n?/g, "\n").split("\n");
      let list = null;
      let code = null;
      let codeLanguage = "";
      const closeList = () => {
        if (list) {
          output.push(`</${list}>`);
          list = null;
        }
      };
      lines.forEach((line) => {
        const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
        if (fence) {
          closeList();
          if (code) {
            const label = codeLanguage ? `<span>${esc(codeLanguage)}</span>` : "";
            output.push(`<pre>${label}<code>${esc(code.join("\n"))}</code></pre>`);
            code = null;
            codeLanguage = "";
          } else {
            code = [];
            codeLanguage = fence[1] || "";
          }
          return;
        }
        if (code) {
          code.push(line);
          return;
        }
        if (!line.trim()) {
          closeList();
          output.push("");
          return;
        }
        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
          closeList();
          const level = heading[1].length;
          output.push(`<h${level}>${renderMarkdownInline(heading[2])}</h${level}>`);
          return;
        }
        if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
          closeList();
          output.push("<hr>");
          return;
        }
        const quote = line.match(/^\s*>\s?(.*)$/);
        if (quote) {
          closeList();
          output.push(`<blockquote>${renderMarkdownInline(quote[1])}</blockquote>`);
          return;
        }
        const unordered = line.match(/^\s*[-+*]\s+(.+)$/);
        const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
        if (unordered || ordered) {
          const nextList = unordered ? "ul" : "ol";
          if (list !== nextList) {
            closeList();
            list = nextList;
            output.push(`<${list}>`);
          }
          const item = (unordered || ordered)[1];
          const task = item.match(/^\[([ xX])\]\s+(.+)$/);
          output.push(task ? `<li class="task"><input type="checkbox" disabled${task[1].toLowerCase() === "x" ? " checked" : ""}>${renderMarkdownInline(task[2])}</li>` : `<li>${renderMarkdownInline(item)}</li>`);
          return;
        }
        closeList();
        output.push(`<p>${renderMarkdownInline(line)}</p>`);
      });
      closeList();
      if (code) output.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      return output.join("\n") || '<p class="empty-preview">Nothing to preview yet.</p>';
    }
    function openNotepad(key, seed, title) {
      if (seed == null) {
        const existing = wins.find((w2) => w2.noteKey === key);
        if (existing) {
          focusWin(existing);
          return;
        }
      }
      const markdownMode = key !== "__export__";
      const rawName = title || (key === "welcome" ? "Untitled" : key);
      const noteName = markdownMode && !/\.[a-z0-9]+$/i.test(rawName) ? rawName + ".md" : rawName;
      const w = makeWindow({ title: noteName + " - Notepad", icon: ICONS.notepad, kind: "notepad", w: markdownMode ? 720 : 520, h: markdownMode ? 480 : 380 });
      const mb = el("div", "menubar");
      w.noteKey = key;
      const toolbar = el("div", "note-toolbar");
      const workspace = el("div", "note-workspace edit-only");
      const ta = el("textarea", "note in");
      const preview = el("div", "note-preview in");
      const status = el("div", "status");
      const s1 = el("div");
      s1.style.flex = "1";
      const s2 = el("div", null, markdownMode ? "Markdown" : "Text");
      status.append(s1, s2);
      ta.value = seed != null ? seed : state.notes[key] || "";
      ta.spellcheck = markdownMode;
      ta.setAttribute("aria-label", markdownMode ? "Markdown source" : "Notepad text");
      preview.tabIndex = 0;
      preview.setAttribute("aria-label", "Markdown preview");
      workspace.append(ta, preview);
      let viewMode = "edit";
      let flashTimer = 0;
      let previewFrame = 0;
      const viewButtons = {};
      const store = () => {
        if (key !== "__export__") {
          state.notes[key] = ta.value;
          save();
        }
      };
      const info = () => {
        const words = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
        return `${ta.value.length} chars \xB7 ${words} words \xB7 ${ta.value.split("\n").length} lines` + (key === "__export__" ? " \xB7 not saved" : " \xB7 autosaved");
      };
      const updatePreview = () => {
        if (!markdownMode) return;
        preview.innerHTML = renderMarkdown(ta.value);
      };
      const queuePreview = () => {
        if (!markdownMode || viewMode === "edit") return;
        if (previewFrame) cancelAnimationFrame(previewFrame);
        previewFrame = requestAnimationFrame(() => {
          previewFrame = 0;
          updatePreview();
        });
      };
      const flash = (message) => {
        s1.textContent = message;
        if (flashTimer) window.clearTimeout(flashTimer);
        flashTimer = window.setTimeout(() => {
          s1.textContent = info();
        }, 1400);
      };
      const changed = () => {
        store();
        s1.textContent = info();
        queuePreview();
      };
      const setView = (mode) => {
        viewMode = mode;
        workspace.className = "note-workspace " + (mode === "edit" ? "edit-only" : mode === "preview" ? "preview-only" : "split");
        Object.keys(viewButtons).forEach((name) => {
          const button2 = viewButtons[name];
          if (button2) button2.setAttribute("aria-pressed", String(name === mode));
        });
        if (mode !== "edit") updatePreview();
        s2.textContent = mode === "edit" ? "Markdown" : mode[0].toUpperCase() + mode.slice(1);
        if (mode !== "preview") setTimeout(() => ta.focus(), 0);
      };
      const replaceSelection = (before, after, placeholder) => {
        const start = ta.selectionStart, end = ta.selectionEnd;
        const selected = ta.value.slice(start, end) || placeholder;
        ta.setRangeText(before + selected + after, start, end, "end");
        ta.setSelectionRange(start + before.length, start + before.length + selected.length);
        changed();
        ta.focus();
      };
      const prefixLines = (prefix, strip) => {
        const start = ta.value.lastIndexOf("\n", Math.max(0, ta.selectionStart - 1)) + 1;
        const nextBreak = ta.value.indexOf("\n", ta.selectionEnd);
        const end = nextBreak < 0 ? ta.value.length : nextBreak;
        const replacement = ta.value.slice(start, end).split("\n").map((line) => prefix + (strip ? line.replace(strip, "") : line)).join("\n");
        ta.setRangeText(replacement, start, end, "select");
        changed();
        ta.focus();
      };
      const insertLink = () => {
        const start = ta.selectionStart, end = ta.selectionEnd;
        const label = ta.value.slice(start, end) || "link text";
        const url = "https://example.com";
        ta.setRangeText(`[${label}](${url})`, start, end, "end");
        const urlStart = start + label.length + 3;
        ta.setSelectionRange(urlStart, urlStart + url.length);
        changed();
        ta.focus();
      };
      const insertCode = () => {
        const selected = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        selected.includes("\n") ? replaceSelection("```\n", "\n```", "code") : replaceSelection("`", "`", "code");
      };
      const downloadMarkdown = () => {
        const blob = new Blob([ta.value], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = noteName.replace(/[^a-z0-9._-]+/gi, "-") || "Untitled.md";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        flash("Markdown downloaded.");
      };
      const formatting = {
        heading: () => prefixLines("# ", /^#{1,6}\s+/),
        bold: () => replaceSelection("**", "**", "bold text"),
        italic: () => replaceSelection("*", "*", "italic text"),
        strike: () => replaceSelection("~~", "~~", "struck text"),
        bullet: () => prefixLines("- ", /^[-+*]\s+/),
        numbered: () => prefixLines("1. ", /^\d+[.)]\s+/),
        task: () => prefixLines("- [ ] ", /^[-+*]\s+(?:\[[ xX]\]\s+)?/),
        quote: () => prefixLines("> ", /^>\s?/),
        code: insertCode,
        link: insertLink
      };
      const addTool = (label, titleText, action) => {
        const button2 = el("button", null, label);
        button2.type = "button";
        button2.title = titleText;
        button2.setAttribute("aria-label", titleText);
        button2.onclick = action;
        toolbar.appendChild(button2);
        return button2;
      };
      if (markdownMode) {
        addTool("H1", "Heading", formatting.heading);
        addTool("B", "Bold (Ctrl+B)", formatting.bold).classList.add("strong");
        addTool("I", "Italic (Ctrl+I)", formatting.italic).classList.add("italic");
        addTool("S", "Strikethrough", formatting.strike).classList.add("strike");
        toolbar.appendChild(el("span", "sep"));
        addTool("\u2022", "Bulleted list", formatting.bullet);
        addTool("1.", "Numbered list", formatting.numbered);
        addTool("\u2610", "Task list", formatting.task);
        addTool("\u276F", "Block quote", formatting.quote);
        addTool("<>", "Inline or fenced code", formatting.code);
        addTool("\u{1F517}", "Link", formatting.link);
        toolbar.appendChild(el("span", "spacer"));
        ["edit", "split", "preview"].forEach((mode) => {
          const label = mode[0].toUpperCase() + mode.slice(1);
          viewButtons[mode] = addTool(label, `${label} view`, () => setView(mode));
        });
      }
      const copyMarkdown = () => {
        ta.select();
        const done = (ok) => flash(ok ? markdownMode ? "Copied Markdown." : "Copied text." : "Could not copy \u2014 press Ctrl+C.");
        if (navigator.clipboard && navigator.clipboard.writeText)
          navigator.clipboard.writeText(ta.value).then(() => done(true), () => done(false));
        else done(!!(document.execCommand && document.execCommand("copy")));
      };
      ["File", "Edit", ...markdownMode ? ["Format", "View"] : [], "Help"].forEach((m) => {
        const s = el("span", null, m);
        s.onclick = () => {
          const r = s.getBoundingClientRect();
          if (m === "File") menu(r.left, r.bottom, [
            { label: "Save", action: () => {
              store();
              flash("Saved.");
            } },
            { label: "Recovered copies\u2026", action: () => {
              const copies = Object.keys(state.notes).filter((k) => k.startsWith("Recovered ")).reverse();
              if (!copies.length) return say("No conflicting edits in this tab.", "Notepad");
              menu(parseFloat(ctx.style.left), parseFloat(ctx.style.top), copies.map((k) => ({ label: k, action: () => openNotepad(k) })));
            } },
            { label: markdownMode ? "Copy Markdown" : "Select all & copy", action: copyMarkdown },
            ...markdownMode ? [{ label: "Download .md", action: downloadMarkdown }] : [],
            "-",
            { label: "Close", action: () => w.close() }
          ]);
          else if (m === "Edit") menu(r.left, r.bottom, [
            { label: "Select all", action: () => {
              ta.focus();
              ta.select();
            } },
            { label: "Clear", action: () => {
              ta.value = "";
              changed();
            } },
            { label: "Word wrap (always on)", disabled: true }
          ]);
          else if (m === "Format") menu(r.left, r.bottom, [
            { label: "Heading", action: formatting.heading },
            { label: "Bold", action: formatting.bold },
            { label: "Italic", action: formatting.italic },
            { label: "Strikethrough", action: formatting.strike },
            "-",
            { label: "Bulleted list", action: formatting.bullet },
            { label: "Numbered list", action: formatting.numbered },
            { label: "Task list", action: formatting.task },
            { label: "Block quote", action: formatting.quote },
            { label: "Code", action: formatting.code },
            { label: "Link", action: formatting.link }
          ]);
          else if (m === "View") menu(r.left, r.bottom, [
            { label: "Edit", action: () => setView("edit") },
            { label: "Split", action: () => setView("split") },
            { label: "Preview", action: () => setView("preview") }
          ]);
          else menu(r.left, r.bottom, markdownMode ? [
            { label: "Markdown syntax", action: () => say("# Heading\n**bold**  *italic*  ~~strike~~\n- list  1. numbered  - [ ] task\n> quote\n`inline code` or fenced code\n[link text](https://example.com)", "Markdown syntax") },
            { label: "About Notepad", action: () => say(`${activeTheme.shortName} Notepad.
Markdown text is stored in this browser only.`, "About") }
          ] : [
            { label: "About Notepad", action: () => say(`${activeTheme.shortName} Notepad.
Text is stored in this browser only.`, "About") }
          ]);
        };
        mb.appendChild(s);
      });
      w.body.appendChild(mb);
      if (markdownMode) w.body.appendChild(toolbar);
      w.body.append(workspace, status);
      ta.addEventListener("input", changed);
      ta.addEventListener("keydown", (event) => {
        if (!markdownMode || !event.ctrlKey) return;
        if (event.key.toLowerCase() === "b") {
          event.preventDefault();
          formatting.bold();
        } else if (event.key.toLowerCase() === "i") {
          event.preventDefault();
          formatting.italic();
        } else if (event.altKey && event.key.toLowerCase() === "p") {
          event.preventDefault();
          setView(viewMode === "edit" ? "split" : "edit");
        }
      });
      s1.textContent = info();
      if (markdownMode) setView("edit");
      setTimeout(() => ta.focus(), 30);
      return w;
    }
    function openMiniEditor(options = {}) {
      const ex = wins.find((x) => x.kind === "npp");
      if (ex) {
        if (options.coto) ex.api.openCotoDocument?.();
        if (options.guide) ex.api.openCotoGuide?.(options.guideTopic);
        focusWin(ex);
        return ex;
      }
      const doc = state.npp = Object.assign({
        name: "Untitled.txt",
        language: "Plain text",
        wrap: false,
        fontSize: 12,
        text: ""
      }, state.npp || {});
      if (options.coto) Object.assign(doc, { name: state.coto.sourceName, language: "Coto", text: state.coto.source });
      let linkedToCoto = isCotoEditorDocument(doc);
      if (linkedToCoto && !options.coto) syncCotoDocument(doc.text, doc.name, "minieditor");
      const w = makeWindow({ title: doc.name + " \u2014 MiniEditor", icon: ICONS.npp, kind: "npp", w: 760, h: 520 });
      const mb = el("div", "menubar");
      const toolbar = el("div", "npp-toolbar");
      const tabs = el("div", "npp-tabs");
      const tab = el("div", "npp-tab");
      const tabName = el("span", null, doc.name);
      tab.title = doc.name;
      tab.appendChild(tabName);
      tabs.appendChild(tab);
      const editor = el("div", "npp-editor");
      const lines = el("pre", "npp-lines");
      const ta = el("textarea", "npp-text");
      ta.value = doc.text || "";
      ta.spellcheck = false;
      ta.wrap = doc.wrap ? "soft" : "off";
      ta.setAttribute("aria-label", "MiniEditor document editor");
      editor.append(lines, ta);
      const workspace = el("div", "npp-workspace");
      const guidePanel = el("aside", "npp-coto-guide");
      guidePanel.hidden = true;
      guidePanel.setAttribute("aria-label", "Coto Standard Library");
      const guideHeader = el("div", "npp-guide-header");
      const guideIcon = el("img");
      guideIcon.src = ICONS.coto;
      guideIcon.alt = "";
      const guideIdentity = el("span");
      guideIdentity.append(el("strong", null, "Coto Standard Library"), el("small", null, "DATA \xB7 SYNTAX \xB7 FUNCTIONS \xB7 FORMULAS"));
      const guideClose = el("button", "npp-guide-close", "\xD7");
      guideClose.type = "button";
      guideClose.title = "Close Coto Standard Library";
      guideHeader.append(guideIcon, guideIdentity, guideClose);
      const guideSearch = el("div", "npp-guide-search");
      const guideSearchInput = el("input");
      guideSearchInput.type = "search";
      guideSearchInput.placeholder = "Search Coto\u2026";
      guideSearchInput.setAttribute("aria-label", "Search Coto syntax, functions, and formulas");
      const guideSearchClear = el("button", null, "\xD7");
      guideSearchClear.type = "button";
      guideSearchClear.title = "Clear library search";
      guideSearchClear.hidden = true;
      guideSearch.append(guideSearchInput, guideSearchClear);
      const guideNav = el("div", "npp-guide-nav");
      const guideSelect = el("select");
      guideSelect.setAttribute("aria-label", "Coto library reference");
      COTO_GUIDE_TOPICS.forEach((topic, index) => {
        const option = el("option", null, `${String(index + 1).padStart(2, "0")} \xB7 ${topic.category} \xB7 ${topic.title}`);
        option.value = topic.id;
        guideSelect.appendChild(option);
      });
      guideNav.append(el("span", null, "REFERENCE"), guideSelect);
      const guideBody = el("div", "npp-guide-body");
      const guideResults = el("section", "npp-guide-results");
      guideResults.hidden = true;
      const guideResultMeta = el("div", "npp-guide-result-meta");
      const guideResultList = el("div", "npp-guide-result-list");
      guideResults.append(guideResultMeta, guideResultList);
      const guideArticle = el("article", "npp-guide-article");
      const guidePrompt = el("div", "npp-guide-prompt");
      const guideCategory = el("div", "npp-guide-category");
      const guideTitle = el("h3");
      const guideSummary = el("p", "npp-guide-summary");
      const guidePoints = el("ul", "npp-guide-points");
      const guideCodeLabel = el("div", "npp-guide-label npp-guide-code-heading");
      const guideCopy = el("button", null, "Copy");
      guideCopy.type = "button";
      guideCopy.title = "Copy this Coto example";
      guideCodeLabel.append(el("span", null, "EXAMPLE"), guideCopy);
      const guideCode = el("pre", "npp-guide-code");
      const guideTryLabel = el("div", "npp-guide-label", "TRY IN COTO SHELL");
      const guideCommands = el("div", "npp-guide-commands");
      guideArticle.append(guidePrompt, guideCategory, guideTitle, guideSummary, guidePoints, guideCodeLabel, guideCode, guideTryLabel, guideCommands);
      guideBody.append(guideResults, guideArticle);
      const guideFooter = el("div", "npp-guide-footer");
      const guidePrev = el("button", null, "\u2039 Prev");
      const guideNext = el("button", null, "Next \u203A");
      const guideLoad = el("button", null, "Load Example");
      const guideShell = el("button", null, "Open CS");
      [guidePrev, guideNext, guideLoad, guideShell].forEach((button2) => button2.type = "button");
      guideFooter.append(guidePrev, guideNext, guideLoad, guideShell);
      const guideLegal = el("div", "npp-guide-legal");
      guideLegal.title = `${COTO_PRODUCT_FAMILY}
${COTO_COPYRIGHT}`;
      guideLegal.append(el("strong", null, COTO_COMPANY), el("span", null, "\xA9 2026 \xB7 ALL RIGHTS RESERVED"));
      guidePanel.append(guideHeader, guideSearch, guideNav, guideBody, guideFooter, guideLegal);
      workspace.append(editor, guidePanel);
      const status = el("div", "npp-status");
      const message = el("span", "npp-message", "Ready");
      const counts = el("span", "npp-counts", "");
      const position = el("span", "npp-position", "Ln 1, Col 1");
      const encoding = el("span", null, "UTF-8");
      const langStatus = el("span", null, doc.language);
      const cotoLinkStatus = el("span", "npp-coto-link", "");
      const zoomStatus = el("span", "npp-zoom", "100%");
      status.append(message, counts, position, encoding, langStatus, cotoLinkStatus, zoomStatus);
      let flashTimer = null;
      let refreshCotoTools = () => {
      };
      let openCotoGuide = (topic) => {
      };
      const flash = (text) => {
        clearTimeout(flashTimer);
        message.textContent = text;
        flashTimer = setTimeout(() => {
          message.textContent = "Saved locally";
        }, 1500);
      };
      const saveNow = () => {
        doc.text = ta.value;
        state.npp = doc;
        if (linkedToCoto) syncCotoDocument(doc.text, doc.name, "minieditor");
        else save();
      };
      const queueSavedMessage = () => {
        clearTimeout(flashTimer);
        message.textContent = "Saving\u2026";
        flashTimer = setTimeout(() => {
          message.textContent = "Saved locally";
        }, 260);
      };
      const refreshPosition = () => {
        const before = ta.value.slice(0, ta.selectionStart);
        const line = before.split("\n").length;
        const lastBreak = before.lastIndexOf("\n");
        const selected = Math.abs(ta.selectionEnd - ta.selectionStart);
        position.textContent = "Ln " + line + ", Col " + (before.length - lastBreak) + (selected ? " \xB7 Sel " + selected : "");
      };
      const refreshEditor = () => {
        const lineCount = Math.max(1, ta.value.split("\n").length);
        const wordCount = (ta.value.match(/\S+/g) || []).length;
        lines.textContent = Array.from({ length: lineCount }, (_, i) => i + 1).join("\n");
        lines.style.flexBasis = Math.max(44, String(lineCount).length * 8 + 20) + "px";
        counts.textContent = lineCount + " lines \xB7 " + wordCount + " words \xB7 " + ta.value.length + " chars";
        refreshPosition();
      };
      const syncDocumentName = () => {
        tabName.textContent = doc.name;
        tab.title = doc.name;
        w.setTitle(doc.name + " \u2014 MiniEditor");
      };
      const setWrap = (on) => {
        doc.wrap = !!on;
        ta.wrap = doc.wrap ? "soft" : "off";
        ta.classList.toggle("wrap", doc.wrap);
        bWrap.classList.toggle("pressed", doc.wrap);
        bWrap.setAttribute("aria-pressed", doc.wrap ? "true" : "false");
        saveNow();
      };
      const setFontSize = (size) => {
        doc.fontSize = Math.max(10, Math.min(18, Number(size) || 12));
        editor.style.setProperty("--editor-font-size", doc.fontSize + "px");
        zoomStatus.textContent = Math.round(doc.fontSize / 12 * 100) + "%";
        saveNow();
      };
      const rename = async () => {
        const r = await dialog({ title: "Rename document", icon: ICONS.npp, fields: [{ key: "name", label: "File name:", value: doc.name }] });
        if (!r || !r.name.trim()) return;
        doc.name = r.name.trim();
        if (/\.coto$/i.test(doc.name)) {
          doc.language = "Coto";
          linkedToCoto = true;
          language.value = doc.language;
          langStatus.textContent = doc.language;
        }
        syncDocumentName();
        refreshCotoTools();
        saveNow();
        flash("Renamed");
      };
      const newDocument = async () => {
        if (ta.value.trim() && !await ask("Start a new document? Your current document is already saved locally.", "MiniEditor")) return;
        ta.value = "";
        doc.name = "Untitled.txt";
        doc.language = "Plain text";
        linkedToCoto = false;
        language.value = doc.language;
        langStatus.textContent = doc.language;
        syncDocumentName();
        refreshCotoTools();
        saveNow();
        refreshEditor();
        ta.focus();
        flash("New document");
      };
      let lastFind = "";
      const findNext = (query) => {
        const needleText = query || lastFind;
        if (!needleText) {
          findText();
          return;
        }
        lastFind = needleText;
        const haystack = ta.value.toLowerCase(), needle = needleText.toLowerCase();
        let at = haystack.indexOf(needle, ta.selectionEnd);
        if (at < 0) at = haystack.indexOf(needle, 0);
        if (at < 0) {
          flash("Text not found");
          return;
        }
        ta.focus();
        ta.setSelectionRange(at, at + needleText.length);
        refreshPosition();
        flash("Match selected");
      };
      const findText = async () => {
        const r = await dialog({ title: "Find", icon: ICONS.find, fields: [{ key: "query", label: "Find what:", value: lastFind }] });
        if (!r || !r.query) return;
        findNext(r.query);
      };
      const replaceText = async () => {
        const selected = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        const r = await dialog({ title: "Replace all", icon: ICONS.find, fields: [
          { key: "find", label: "Find what:", value: selected || lastFind },
          { key: "replacement", label: "Replace with:", value: "" }
        ], buttons: [{ label: "Replace all", value: true, primary: true }, { label: "Cancel", value: null }] });
        if (!r || !r.find) return;
        lastFind = r.find;
        const pieces = ta.value.split(r.find);
        const replacements = pieces.length - 1;
        if (!replacements) {
          flash("Text not found");
          ta.focus();
          return;
        }
        ta.value = pieces.join(r.replacement);
        saveNow();
        refreshEditor();
        queueSavedMessage();
        ta.focus();
        flash(replacements + (replacements === 1 ? " replacement" : " replacements"));
      };
      const goToLine = async () => {
        const current = ta.value.slice(0, ta.selectionStart).split("\n").length;
        const r = await dialog({ title: "Go to line", icon: ICONS.find, fields: [{ key: "line", label: "Line number:", value: String(current) }] });
        if (!r) return;
        const allLines = ta.value.split("\n");
        const target = Math.max(1, Math.min(allLines.length, parseInt(r.line, 10) || 1));
        const at = allLines.slice(0, target - 1).reduce((n, line) => n + line.length + 1, 0);
        ta.focus();
        ta.setSelectionRange(at, at);
        refreshPosition();
        flash("Line " + target);
      };
      const copyAll = () => {
        ta.select();
        const done = (ok) => flash(ok ? "Copied to clipboard" : "Press Ctrl+C to copy");
        if (navigator.clipboard && navigator.clipboard.writeText)
          navigator.clipboard.writeText(ta.value).then(() => done(true), () => done(false));
        else done(!!(document.execCommand && document.execCommand("copy")));
      };
      const downloadDocument = () => {
        saveNow();
        const safeName = (doc.name || "Untitled.txt").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
        const url = URL.createObjectURL(new Blob([ta.value], { type: "text/plain;charset=utf-8" }));
        const a = el("a");
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1e3);
        flash("Downloaded " + safeName);
      };
      const fileInput = el("input", "npp-file-input");
      fileInput.type = "file";
      fileInput.accept = ".txt,.md,.markdown,.coto,.js,.mjs,.cjs,.html,.htm,.css,.json,.xml,.csv,.log,.sh,.ps1,text/*";
      const languageForName = (name) => {
        const ext = (name.split(".").pop() || "").toLowerCase();
        return { coto: "Coto", js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", html: "HTML", htm: "HTML", css: "CSS", json: "JSON", md: "Markdown", markdown: "Markdown", sh: "Shell", ps1: "PowerShell" }[ext] || "Plain text";
      };
      const loadFile = async (file) => {
        if (!file) return;
        if (ta.value.trim() && !await ask("Open '" + file.name + "'? Your current document is already saved locally.", "MiniEditor")) return;
        try {
          ta.value = await file.text();
          doc.name = file.name || "Untitled.txt";
          doc.language = languageForName(doc.name);
          linkedToCoto = doc.language === "Coto";
          language.value = doc.language;
          langStatus.textContent = doc.language;
          syncDocumentName();
          refreshCotoTools();
          saveNow();
          refreshEditor();
          ta.scrollTop = 0;
          lines.scrollTop = 0;
          ta.focus();
          flash(linkedToCoto ? "Opened and synced " + doc.name : "Opened " + doc.name);
        } catch (e) {
          say("MiniEditor could not read that file.", "Open file");
        }
      };
      fileInput.onchange = () => {
        const file = fileInput.files && fileInput.files[0];
        loadFile(file).finally(() => {
          fileInput.value = "";
        });
      };
      ["File", "Edit", "View", "Language", "Help"].forEach((name) => {
        const item = el("span", null, name);
        item.onclick = () => {
          const r = item.getBoundingClientRect();
          if (name === "File") menu(r.left, r.bottom, [
            { label: "New                 Ctrl+N", action: newDocument },
            { label: "Open text file\u2026  Ctrl+O", action: () => fileInput.click() },
            "-",
            { label: "Save locally      Ctrl+S", action: () => {
              saveNow();
              flash("Saved locally");
            } },
            { label: "Download copy\u2026", action: downloadDocument },
            { label: "Rename\u2026", action: rename },
            "-",
            { label: "Select all & copy", action: copyAll },
            "-",
            { label: "Close", action: () => w.close() }
          ]);
          else if (name === "Edit") menu(r.left, r.bottom, [
            { label: "Undo              Ctrl+Z", action: () => {
              ta.focus();
              document.execCommand("undo");
              refreshEditor();
              saveNow();
            } },
            { label: "Redo              Ctrl+Y", action: () => {
              ta.focus();
              document.execCommand("redo");
              refreshEditor();
              saveNow();
            } },
            "-",
            { label: "Select all        Ctrl+A", action: () => {
              ta.focus();
              ta.select();
              refreshPosition();
            } },
            "-",
            { label: "Find\u2026             Ctrl+F", action: findText },
            { label: "Find next              F3", action: () => findNext() },
            { label: "Replace all\u2026      Ctrl+H", action: replaceText },
            { label: "Go to line\u2026       Ctrl+G", action: goToLine }
          ]);
          else if (name === "View") menu(r.left, r.bottom, [
            { label: (doc.wrap ? "\u2713 " : "") + "Word wrap", action: () => setWrap(!doc.wrap) },
            "-",
            { label: "Zoom in        Ctrl++", action: () => setFontSize(doc.fontSize + 1) },
            { label: "Zoom out       Ctrl+-", action: () => setFontSize(doc.fontSize - 1) },
            { label: "Reset zoom     Ctrl+0", action: () => setFontSize(12) }
          ]);
          else if (name === "Language") menu(r.left, r.bottom, LANGUAGES.map((label) => ({ label: (doc.language === label ? "\u2713 " : "") + label, action: () => setLanguage(label) })));
          else menu(r.left, r.bottom, [
            { label: "Coto Standard Library      F1", action: () => openCotoGuide(guideSelect.value) },
            "-",
            { label: "Keyboard shortcuts", action: () => say("F1      Coto Standard Library\nCtrl+N  New document\nCtrl+O  Open text file\nCtrl+S  Save locally\nCtrl+F  Find\nF3      Find next\nCtrl+H  Replace all\nCtrl+G  Go to line\nCtrl++ / Ctrl+-  Zoom\nTab / Shift+Tab  Indent / outdent", "MiniEditor shortcuts") },
            "-",
            { label: "About MiniEditor", action: () => say(`A small, focused editor for ${activeTheme.shortName}. Documents autosave in this browser, and can be opened from or downloaded to your computer.`, "MiniEditor") }
          ]);
        };
        mb.appendChild(item);
      });
      const bNew = el("button", null, "New");
      bNew.onclick = newDocument;
      const bOpen = el("button", null, "Open");
      bOpen.onclick = () => fileInput.click();
      const bSave = el("button", null, "Save");
      bSave.onclick = () => {
        saveNow();
        flash("Saved locally");
      };
      const bDownload = el("button", null, "Download");
      bDownload.onclick = downloadDocument;
      const bFind = el("button", null, "Find");
      bFind.onclick = findText;
      const bWrap = el("button", null, "Wrap");
      bWrap.onclick = () => setWrap(!doc.wrap);
      [[bNew, "New document (Ctrl+N)"], [bOpen, "Open a text file (Ctrl+O)"], [bSave, "Save in this browser (Ctrl+S)"], [bDownload, "Download a copy"], [bFind, "Find text (Ctrl+F)"], [bWrap, "Toggle word wrap"]].forEach(([button2, title]) => button2.title = title);
      const language = el("select");
      const LANGUAGES = ["Plain text", "Coto", "JavaScript", "HTML", "CSS", "JSON", "Markdown", "Shell", "PowerShell"];
      LANGUAGES.forEach((name) => {
        const o = el("option", null, name);
        o.value = name;
        if (name === doc.language) o.selected = true;
        language.appendChild(o);
      });
      const setLanguage = (name) => {
        doc.language = name;
        linkedToCoto = name === "Coto";
        if (linkedToCoto && !/\.coto$/i.test(doc.name)) {
          doc.name = doc.name.replace(/\.[^.]+$/, "") + ".coto";
          syncDocumentName();
        }
        language.value = name;
        langStatus.textContent = name;
        refreshCotoTools();
        saveNow();
        flash(linkedToCoto ? "Coto workspace linked" : name + " mode");
      };
      language.onchange = () => setLanguage(language.value);
      const languageLabel = el("label");
      languageLabel.append(el("span", null, "Language:"), language);
      const cotoSeparator = el("span", "sep");
      const bCotoCheck = el("button", null, "Coto Check");
      const bCotoRun = el("button", null, "Run in CS");
      const bCotoGuide = el("button", null, "Coto Library");
      bCotoCheck.title = "Check the shared Coto source";
      bCotoRun.title = "Run this source in Coto Shell";
      bCotoGuide.title = "Search Coto syntax, functions, and formulas (F1)";
      bCotoCheck.onclick = () => {
        saveNow();
        const result = compileCoto(state.coto.source);
        if (result.ok) flash(`Coto check passed \xB7 ${result.instructions} instruction(s)`);
        else flash(result.diagnostics[0] ? `${result.diagnostics[0].code}: ${result.diagnostics[0].message}` : "Coto check failed");
      };
      bCotoRun.onclick = () => {
        saveNow();
        const shell = openTerminal("coto");
        setTimeout(() => {
          shell.out("");
          runCommand(shell, "run");
          shell.refreshPrompt();
        }, 60);
      };
      bCotoGuide.onclick = () => {
        if (guidePanel.hidden) openCotoGuide(guideSelect.value);
        else {
          guidePanel.hidden = true;
          ta.focus();
        }
      };
      const cotoControls = [bCotoCheck, bCotoRun];
      refreshCotoTools = () => {
        cotoControls.forEach((control) => control.hidden = !linkedToCoto);
        cotoLinkStatus.hidden = !linkedToCoto;
        cotoLinkStatus.textContent = linkedToCoto ? "COTO SYNC" : "";
      };
      toolbar.append(bNew, bOpen, bSave, bDownload, el("span", "sep"), bFind, bWrap, el("span", "sep"), languageLabel, cotoSeparator, bCotoCheck, bCotoRun, bCotoGuide, fileInput);
      const loadSharedCotoDocument = () => {
        linkedToCoto = true;
        doc.name = state.coto.sourceName;
        doc.language = "Coto";
        doc.text = state.coto.source;
        ta.value = doc.text;
        language.value = doc.language;
        langStatus.textContent = doc.language;
        syncDocumentName();
        refreshCotoTools();
        refreshEditor();
        save();
        ta.focus();
        flash("Linked to shared Coto workspace");
      };
      w.api.openCotoDocument = loadSharedCotoDocument;
      let currentGuideTopic = findCotoGuideTopic(options.guideTopic) || COTO_GUIDE_TOPICS[0];
      const renderCotoGuide = (requested) => {
        currentGuideTopic = findCotoGuideTopic(requested) || currentGuideTopic || COTO_GUIDE_TOPICS[0];
        const index = COTO_GUIDE_TOPICS.indexOf(currentGuideTopic);
        guideSearchInput.value = "";
        guideSearchClear.hidden = true;
        guideResults.hidden = true;
        guideArticle.hidden = false;
        guideFooter.hidden = false;
        guideSelect.value = currentGuideTopic.id;
        guidePrompt.textContent = `CS /guide/${currentGuideTopic.id} \u203A`;
        guideCategory.textContent = currentGuideTopic.category;
        guideTitle.textContent = `${String(index + 1).padStart(2, "0")} \xB7 ${currentGuideTopic.title}`;
        guideSummary.textContent = currentGuideTopic.summary;
        guidePoints.replaceChildren(...currentGuideTopic.points.map((point) => el("li", null, point)));
        guideCode.textContent = currentGuideTopic.code;
        guideCommands.replaceChildren(...currentGuideTopic.commands.map((command) => el("code", null, command)));
        guidePrev.disabled = index === 0;
        guideNext.disabled = index === COTO_GUIDE_TOPICS.length - 1;
        guideLoad.hidden = !currentGuideTopic.sample;
        guideLoad.textContent = currentGuideTopic.sample ? `Load ${COTO_SAMPLES[currentGuideTopic.sample].label}` : "Load Example";
        guideBody.scrollTop = 0;
      };
      const renderCotoSearch = () => {
        const query = guideSearchInput.value.trim();
        guideSearchClear.hidden = !query;
        if (!query) {
          guideResults.hidden = true;
          guideArticle.hidden = false;
          guideFooter.hidden = false;
          return;
        }
        const matches = searchCotoGuideTopics(query);
        guideArticle.hidden = true;
        guideResults.hidden = false;
        guideFooter.hidden = true;
        guideResultMeta.textContent = matches.length ? `${matches.length} ${matches.length === 1 ? "result" : "results"} for \u201C${query}\u201D` : `No Coto references found for \u201C${query}\u201D`;
        if (!matches.length) {
          guideResultList.replaceChildren(el("p", "npp-guide-empty", "Try data card, Spanglish, display, bool, or arithmetic."));
        } else {
          guideResultList.replaceChildren(...matches.map((topic) => {
            const result = el("button", "npp-guide-result");
            result.type = "button";
            result.append(el("span", "npp-guide-result-category", topic.category), el("strong", null, topic.title), el("small", null, topic.summary));
            result.onclick = () => {
              renderCotoGuide(topic.id);
              guideBody.focus();
            };
            return result;
          }));
        }
        guideBody.scrollTop = 0;
      };
      openCotoGuide = (topic) => {
        guidePanel.hidden = false;
        renderCotoGuide(topic);
        setTimeout(() => guideSearchInput.focus(), 0);
      };
      guideSelect.onchange = () => renderCotoGuide(guideSelect.value);
      guideSearchInput.oninput = renderCotoSearch;
      guideSearchInput.onkeydown = (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (guideSearchInput.value) {
            guideSearchInput.value = "";
            renderCotoSearch();
          } else {
            guidePanel.hidden = true;
            ta.focus();
          }
        }
      };
      guideSearchClear.onclick = () => {
        guideSearchInput.value = "";
        renderCotoSearch();
        guideSearchInput.focus();
      };
      guidePrev.onclick = () => {
        const index = Math.max(0, COTO_GUIDE_TOPICS.indexOf(currentGuideTopic) - 1);
        renderCotoGuide(COTO_GUIDE_TOPICS[index].id);
      };
      guideNext.onclick = () => {
        const index = Math.min(COTO_GUIDE_TOPICS.length - 1, COTO_GUIDE_TOPICS.indexOf(currentGuideTopic) + 1);
        renderCotoGuide(COTO_GUIDE_TOPICS[index].id);
      };
      guideClose.onclick = () => {
        guidePanel.hidden = true;
        ta.focus();
      };
      guideLoad.onclick = () => {
        if (!currentGuideTopic.sample) return;
        const sample = COTO_SAMPLES[currentGuideTopic.sample];
        syncCotoDocument(sample.source, sample.name, "guide");
        if (!linkedToCoto) loadSharedCotoDocument();
        flash(`Loaded ${sample.label} from Coto Standard Library`);
      };
      guideCopy.onclick = () => {
        const copied = () => flash(`Copied ${currentGuideTopic.title} example`);
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(currentGuideTopic.code).then(copied, () => say(currentGuideTopic.code, "Copy Coto example"));
        else say(currentGuideTopic.code, "Copy Coto example");
      };
      guideShell.onclick = () => {
        saveNow();
        const shell = openTerminal("coto");
        setTimeout(() => {
          shell.out("");
          runCommand(shell, `guide ${currentGuideTopic.id}`);
          shell.refreshPrompt();
        }, 60);
      };
      w.api.openCotoGuide = openCotoGuide;
      w.api.syncCotoDocument = (update) => {
        if (!linkedToCoto || update.origin === "minieditor") return;
        const cursor = Math.min(ta.selectionStart, update.source.length);
        doc.name = update.name;
        doc.language = "Coto";
        doc.text = update.source;
        ta.value = update.source;
        language.value = doc.language;
        langStatus.textContent = doc.language;
        ta.setSelectionRange(cursor, cursor);
        syncDocumentName();
        refreshCotoTools();
        refreshEditor();
        flash(`Synced from ${cotoOriginLabel(update.origin)}`);
      };
      refreshCotoTools();
      ta.addEventListener("input", () => {
        saveNow();
        refreshEditor();
        queueSavedMessage();
      });
      ta.addEventListener("scroll", () => {
        lines.scrollTop = ta.scrollTop;
      });
      ["click", "keyup", "select"].forEach((type) => ta.addEventListener(type, refreshPosition));
      ta.addEventListener("keydown", (e) => {
        if (e.key === "F1") {
          e.preventDefault();
          openCotoGuide(guideSelect.value);
          return;
        }
        if (e.ctrlKey && (e.key === "n" || e.key === "N")) {
          e.preventDefault();
          newDocument();
          return;
        }
        if (e.ctrlKey && (e.key === "o" || e.key === "O")) {
          e.preventDefault();
          fileInput.click();
          return;
        }
        if (e.ctrlKey && (e.key === "s" || e.key === "S")) {
          e.preventDefault();
          saveNow();
          flash("Saved locally");
          return;
        }
        if (e.ctrlKey && (e.key === "f" || e.key === "F")) {
          e.preventDefault();
          findText();
          return;
        }
        if (e.ctrlKey && (e.key === "h" || e.key === "H")) {
          e.preventDefault();
          replaceText();
          return;
        }
        if (e.ctrlKey && (e.key === "g" || e.key === "G")) {
          e.preventDefault();
          goToLine();
          return;
        }
        if (e.key === "F3") {
          e.preventDefault();
          findNext();
          return;
        }
        if (e.ctrlKey && (e.key === "+" || e.key === "=")) {
          e.preventDefault();
          setFontSize(doc.fontSize + 1);
          return;
        }
        if (e.ctrlKey && e.key === "-") {
          e.preventDefault();
          setFontSize(doc.fontSize - 1);
          return;
        }
        if (e.ctrlKey && e.key === "0") {
          e.preventDefault();
          setFontSize(12);
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          const start = ta.selectionStart, end = ta.selectionEnd;
          const lineStart = ta.value.lastIndexOf("\n", start - 1) + 1;
          const block = ta.value.slice(lineStart, end);
          if (start !== end) {
            const changed = e.shiftKey ? block.replace(/^( {1,2}|\t)/gm, "") : block.replace(/^/gm, "  ");
            ta.setRangeText(changed, lineStart, end, "select");
          } else if (e.shiftKey) {
            const prefix = (ta.value.slice(lineStart).match(/^( {1,2}|\t)/) || [""])[0];
            if (prefix) {
              ta.setRangeText("", lineStart, lineStart + prefix.length, "end");
              ta.setSelectionRange(Math.max(lineStart, start - prefix.length), Math.max(lineStart, start - prefix.length));
            }
          } else ta.setRangeText("  ", start, end, "end");
          saveNow();
          refreshEditor();
          queueSavedMessage();
        }
      });
      editor.addEventListener("dragover", (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
          e.preventDefault();
          editor.classList.add("drop-target");
        }
      });
      editor.addEventListener("dragleave", (e) => {
        if (!editor.contains(e.relatedTarget)) editor.classList.remove("drop-target");
      });
      editor.addEventListener("drop", (e) => {
        e.preventDefault();
        editor.classList.remove("drop-target");
        loadFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
      });
      w.onClose = () => {
        w.api.syncCotoDocument = null;
        w.api.openCotoGuide = null;
        saveNow();
      };
      w.body.append(mb, toolbar, tabs, workspace, status);
      setFontSize(doc.fontSize);
      setWrap(doc.wrap);
      refreshEditor();
      if (options.guide) openCotoGuide(options.guideTopic);
      setTimeout(() => options.guide ? guideSearchInput.focus() : ta.focus(), 40);
      return w;
    }
    function browserAction(fn) {
      return () => void fn().catch((e) => say(e.message, "Browser"));
    }
    function browserSettings(w) {
      const group = el("fieldset");
      group.append(el("legend", null, "Browser integration"));
      if (!AS_EXT) {
        group.append("Available in the unpacked extension.");
        return group;
      }
      group.append(el("div", "hint", "Optional access. Browser bookmarks stay read-only and separate from imported copies."));
      const row = el("div", "row");
      const checks = [];
      const syncAll = () => checks.forEach((check) => void check());
      const events = [chrome.permissions.onAdded, chrome.permissions.onRemoved];
      events.forEach((event) => event.addListener(syncAll));
      w.onClose = () => events.forEach((event) => event.removeListener(syncAll));
      for (const name of Object.keys(labels)) {
        const checkbox = el("input");
        checkbox.type = "checkbox";
        const label = el("label");
        label.append(checkbox, labels[name]);
        row.append(label);
        const sync = async () => {
          checkbox.checked = await granted(name);
        };
        checks.push(sync);
        void sync();
        checkbox.onchange = browserAction(async () => {
          try {
            if (checkbox.checked) await allow(name);
            else await chrome.permissions.remove({ permissions: [name] });
          } finally {
            await sync();
          }
        });
      }
      group.append(row);
      return group;
    }
    function browserView(mode, initial = "") {
      const title = mode === "find" ? "Find" : labels[mode];
      const w = makeWindow({ title, icon: mode === "find" ? ICONS.find : ICONS.folderOpen, kind: "browser", w: 610, h: 420 });
      const toolbar = el("form", "toolbar");
      const field = el("input");
      field.type = "search";
      field.value = initial;
      field.placeholder = mode === "find" ? "Search tabs, bookmarks or the Web" : "Filter " + title;
      field.setAttribute("aria-label", field.placeholder);
      const button2 = el("button", null, mode === "find" ? "Search Web" : "Refresh");
      toolbar.append(field, button2);
      const list = el("div", "live-list in");
      const status = el("div", "status");
      status.append(el("div", null, "Double-click or press Enter to open"));
      w.body.append(toolbar, list, status);
      let generation = 0;
      async function render() {
        const current = ++generation;
        const query = field.value.trim().toLowerCase();
        const content = document.createDocumentFragment();
        function group(name) {
          content.append(el("strong", null, name));
        }
        function add(name, detail, action) {
          if (!(name + " " + detail).toLowerCase().includes(query)) return;
          const item = el("div", "live-item");
          item.tabIndex = 0;
          item.setAttribute("role", "button");
          item.append(el("span", null, name), el("small", null, detail));
          item.title = name + " \u2014 " + detail;
          item.ondblclick = action;
          item.onkeydown = (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              action();
            }
          };
          content.append(item);
        }
        function enable(name) {
          const b = el("button", null, "Enable " + labels[name] + "\u2026");
          b.onclick = browserAction(async () => {
            await allow(name);
            await render();
          });
          content.append(b);
        }
        try {
          if (mode !== "bookmarks") {
            if (await granted("tabs")) {
              let last = -1;
              for (const t of (await liveTabs()).sort((a, b) => a.windowId - b.windowId || a.index - b.index)) {
                if (last !== t.windowId) {
                  last = t.windowId;
                  group("Window " + last);
                }
                add((t.active ? "\u25CF " : "") + t.title, "#" + t.id + "  " + (t.url || ""), browserAction(() => activate(t.id)));
              }
            } else enable("tabs");
          }
        } catch {
          group("Tabs unavailable. Check permissions or refresh.");
        }
        try {
          if (mode !== "tabs") {
            if (await granted("bookmarks")) {
              let visit = function(nodes, path) {
                for (const n of nodes) {
                  if (n.url) add(n.title || n.url, path + n.url, () => go(n.url));
                  else visit(n.children || [], path + (n.title ? n.title + " / " : ""));
                }
              };
              group("Browser Bookmarks  \xB7  Read only");
              visit(await chrome.bookmarks.getTree(), "");
            } else enable("bookmarks");
          }
        } catch {
          group("Bookmarks unavailable. Check permissions or refresh.");
        }
        if (mode === "find") {
          group("MiniOS bookmarks");
          for (const n of Object.values(byId)) {
            if (n.type === "link") add(n.name, n.url, () => go(n.url));
          }
        }
        if (current !== generation) return;
        const count = content.querySelectorAll(".live-item").length;
        if (!count) group("No matching items");
        const focused = list.contains(document.activeElement) ? document.activeElement.title : "";
        list.replaceChildren(content);
        if (focused) (Array.from(list.querySelectorAll(".live-item")).find((item) => item.title === focused) || field).focus({ preventScroll: true });
        status.firstElementChild.textContent = count + " items  \xB7  Double-click or press Enter to open";
      }
      toolbar.onsubmit = (e) => {
        e.preventDefault();
        if (mode === "find" && field.value.trim()) go(searchUrl(field.value.trim()));
        else void render();
      };
      field.oninput = () => void render();
      const stop = watchBrowser(render);
      if (mode === "find") w.api.refresh = render;
      w.onClose = () => {
        generation++;
        stop();
      };
      void render();
      field.focus();
    }
    cmd("navigator", "Open Mini Navigator", openNavigator, ["coto"]);
    cmd("tabs", "List live browser tabs and IDs", async (S) => {
      for (const t of await liveTabs()) S.text(t.id + "  W" + t.windowId + "  " + t.title);
    }, ["coto"]);
    cmd("switch", "Activate a browser tab by ID", async (S, args) => {
      if (!/^\d+$/.test(args[0])) return S.text("Usage: switch <tab ID>", "err");
      await activate(Number(args[0]));
    }, ["coto"]);
    function openSettings() {
      const ex = wins.find((w2) => w2.kind === "settings");
      if (ex) {
        focusWin(ex);
        return;
      }
      const w = makeWindow({ title: activeTheme.menu.settings, icon: ICONS.settings, kind: "settings", w: 540, h: 520 });
      const box = el("div", "fields in");
      box.style.background = "var(--face)";
      const fsSystem = el("fieldset");
      fsSystem.appendChild(el("legend", null, "Desktop style"));
      const systemChoices = el("div", "os-choices");
      Object.keys(THEMES).forEach((appearance) => {
        const profile = THEMES[appearance];
        const label = el("label", "os-choice");
        const radio = el("input");
        radio.type = "radio";
        radio.name = "appearance";
        radio.value = appearance;
        radio.checked = state.appearance === appearance;
        const preview2 = el("img");
        preview2.src = profile.icons.computer;
        preview2.alt = "";
        const copy = el("span");
        copy.append(el("strong", null, profile.name), el("small", null, profile.blurb));
        radio.onchange = () => {
          if (!radio.checked) return;
          setAppearance(appearance);
          w.close();
          setTimeout(openSettings, 0);
        };
        label.append(radio, preview2, copy);
        systemChoices.appendChild(label);
      });
      fsSystem.append(systemChoices, el("div", "hint", "The same folders, notes, apps, and terminal are shared between every style."));
      const intro = el("input");
      intro.type = "checkbox";
      intro.checked = state.intro;
      intro.onchange = () => {
        state.intro = intro.checked;
        save();
      };
      const labelIntro = el("label");
      labelIntro.append(intro, "Play intro when a window starts on MiniOS");
      const restart = el("button", null, "Restart MiniOS\u2026");
      restart.onclick = restartMiniOS;
      const startRow = el("div", "row");
      startRow.append(labelIntro, restart);
      fsSystem.append(startRow);
      box.append(fsSystem, browserSettings(w));
      const fsShell = el("fieldset");
      fsShell.appendChild(el("legend", null, "Default shell"));
      const rowShell = el("div", "row");
      Object.keys(SHELLS).forEach((k) => {
        const lab = el("label");
        const r = el("input");
        r.type = "radio";
        r.name = "shell";
        r.value = k;
        r.checked = state.shell === k;
        r.onchange = () => {
          state.shell = k;
          save();
          applyChrome();
          renderIcons();
        };
        lab.append(r, el("span", null, SHELLS[k].label));
        rowShell.appendChild(lab);
      });
      fsShell.appendChild(rowShell);
      fsShell.appendChild(el("div", "hint", "New terminals start in this shell. Switch any time with: shell dos, shell bash, shell zsh, shell powershell, or shell coto (CS)."));
      box.appendChild(fsShell);
      const fsSearch = el("fieldset");
      fsSearch.appendChild(el("legend", null, "Search & links"));
      const r1 = el("div", "row");
      r1.appendChild(el("span", null, "Search engine:"));
      const sel = el("select");
      Object.keys(ENGINES).forEach((k) => {
        const o = el("option", null, ENGINES[k].name);
        o.value = k;
        if (state.engine === k) o.selected = true;
        sel.appendChild(o);
      });
      sel.onchange = () => {
        state.engine = sel.value;
        save();
        applyChrome();
      };
      r1.appendChild(sel);
      fsSearch.appendChild(r1);
      const r2 = el("div", "row");
      r2.appendChild(el("span", null, "Open links in:"));
      [["same", "This tab"], ["new", "New tab"]].forEach(([v, lbl]) => {
        const lab = el("label");
        const r = el("input");
        r.type = "radio";
        r.name = "lt";
        r.checked = state.linkTarget === v;
        r.onchange = () => {
          state.linkTarget = v;
          save();
        };
        lab.append(r, el("span", null, lbl));
        r2.appendChild(lab);
      });
      fsSearch.appendChild(r2);
      const r2b = el("div", "row");
      const labOmni = el("label");
      const cbOmni = el("input");
      cbOmni.type = "checkbox";
      cbOmni.checked = !!state.showOmni;
      cbOmni.onchange = () => {
        state.showOmni = cbOmni.checked;
        save();
        applyChrome();
      };
      labOmni.append(cbOmni, el("span", null, "Show the search bar on the desktop"));
      r2b.appendChild(labOmni);
      fsSearch.appendChild(r2b);
      const r2c = el("div", "row");
      const labToday = el("label");
      const cbToday = el("input");
      cbToday.id = "startup-setting";
      cbToday.type = "checkbox";
      cbToday.checked = !!state.showToday;
      cbToday.onchange = () => {
        todayVisible = state.showToday = cbToday.checked;
        save();
        applyChrome();
      };
      labToday.append(cbToday, el("span", null, "Show MiniOS Today at startup"));
      r2c.appendChild(labToday);
      fsSearch.appendChild(r2c);
      box.appendChild(fsSearch);
      const fsDateTime = el("fieldset");
      fsDateTime.appendChild(el("legend", null, "Date & time"));
      const timeZoneRow = el("div", "row");
      timeZoneRow.appendChild(el("span", null, "Time zone:"));
      const timeZoneSelect = el("select");
      timeZoneSelect.setAttribute("aria-label", "Time zone");
      TIME_ZONES.forEach(([value, label]) => {
        const option = el("option", null, label);
        option.value = value;
        option.selected = state.timeZone === value;
        timeZoneSelect.appendChild(option);
      });
      if (!TIME_ZONES.some(([value]) => value === state.timeZone)) {
        const option = el("option", null, state.timeZone);
        option.value = state.timeZone;
        option.selected = true;
        timeZoneSelect.appendChild(option);
      }
      timeZoneRow.appendChild(timeZoneSelect);
      fsDateTime.appendChild(timeZoneRow);
      const timeFormatRow = el("div", "row");
      timeFormatRow.appendChild(el("span", null, "Clock format:"));
      [
        ["12", "12-hour (8:30 PM)"],
        ["24", "24-hour (20:30)"]
      ].forEach(([value, label]) => {
        const choice = el("label");
        const radio = el("input");
        radio.type = "radio";
        radio.name = "time-format";
        radio.value = value;
        radio.checked = state.timeFormat === value;
        radio.onchange = () => {
          if (!radio.checked) return;
          state.timeFormat = value;
          save();
          scheduleClock();
          updateTimePreview();
        };
        choice.append(radio, el("span", null, label));
        timeFormatRow.appendChild(choice);
      });
      fsDateTime.appendChild(timeFormatRow);
      const timePreview = el("div", "hint");
      const updateTimePreview = () => {
        timePreview.textContent = "Preview: " + clockLabel(/* @__PURE__ */ new Date()) + " \xB7 daylight saving changes automatically";
      };
      timeZoneSelect.onchange = () => {
        state.timeZone = timeZoneSelect.value;
        save();
        scheduleClock();
        updateTimePreview();
      };
      updateTimePreview();
      fsDateTime.appendChild(timePreview);
      box.appendChild(fsDateTime);
      const fsSound = el("fieldset");
      fsSound.appendChild(el("legend", null, "System sounds"));
      const soundToggleRow = el("div", "row");
      const soundToggleLabel = el("label");
      const soundToggle = el("input");
      soundToggle.type = "checkbox";
      soundToggle.checked = state.soundEnabled;
      soundToggleLabel.append(soundToggle, el("span", null, "Enable retro system sounds"));
      soundToggleRow.appendChild(soundToggleLabel);
      fsSound.appendChild(soundToggleRow);
      const soundVolumeRow = el("div", "row");
      soundVolumeRow.appendChild(el("span", null, "Volume:"));
      const soundVolume = el("input");
      soundVolume.type = "range";
      soundVolume.min = "0";
      soundVolume.max = "100";
      soundVolume.step = "5";
      soundVolume.value = String(state.soundVolume);
      soundVolume.style.flex = "1";
      const soundVolumeValue = el("span", null, `${state.soundVolume}%`);
      soundVolumeValue.style.minWidth = "34px";
      soundVolumeRow.append(soundVolume, soundVolumeValue);
      fsSound.appendChild(soundVolumeRow);
      const soundActions = el("div", "row");
      const testSound = el("button", null, "Preview startup sound");
      testSound.type = "button";
      testSound.onclick = () => playSystemSound("startup");
      soundActions.appendChild(testSound);
      fsSound.appendChild(soundActions);
      const soundHint = el("div", "hint", "Original synthesized tones inspired by 1990s desktop PCs. No downloaded recordings; works offline.");
      fsSound.appendChild(soundHint);
      const refreshSoundControls = () => {
        const available2 = !!AudioContextClass;
        soundVolume.disabled = !state.soundEnabled || !available2;
        testSound.disabled = !state.soundEnabled || !available2;
        soundHint.textContent = available2 ? "Original synthesized tones inspired by 1990s desktop PCs. No downloaded recordings; works offline." : "This browser does not provide the Web Audio feature required for system sounds.";
      };
      soundToggle.onchange = () => {
        state.soundEnabled = soundToggle.checked;
        save();
        refreshSoundControls();
        if (state.soundEnabled) playSystemSound("notify");
      };
      soundVolume.oninput = () => {
        state.soundVolume = Number(soundVolume.value);
        soundVolumeValue.textContent = `${soundVolume.value}%`;
        save();
      };
      soundVolume.onchange = () => playSystemSound("click");
      refreshSoundControls();
      box.appendChild(fsSound);
      const fsLook = el("fieldset");
      fsLook.appendChild(el("legend", null, "Appearance"));
      const r3 = el("div", "row");
      r3.appendChild(el("span", null, "Desktop colour:"));
      SOLID_WALLPAPER_PRESETS.forEach(({ color: c }) => {
        const b = el("button");
        b.style.background = c;
        b.style.minWidth = "26px";
        b.style.width = "26px";
        b.style.height = "20px";
        b.title = c;
        b.onclick = () => {
          state.desktopColor = c;
          save();
          applyChrome();
          refreshWallpaperControls();
        };
        r3.appendChild(b);
      });
      fsLook.appendChild(r3);
      const r4 = el("div", "row");
      r4.appendChild(el("span", null, "User / host:"));
      const iu = el("input");
      iu.type = "text";
      iu.value = state.user;
      iu.style.width = "90px";
      const ih = el("input");
      ih.type = "text";
      ih.value = state.host;
      ih.style.width = "90px";
      iu.oninput = () => {
        state.user = iu.value.replace(/\s/g, "") || "user";
        save();
        scheduleClock();
      };
      ih.oninput = () => {
        state.host = ih.value.replace(/\s/g, "") || "web95";
        save();
      };
      r4.append(iu, el("span", null, "@"), ih);
      fsLook.appendChild(r4);
      const rCrt = el("div", "row");
      const labCrt = el("label");
      const cbCrt = el("input");
      cbCrt.type = "checkbox";
      cbCrt.checked = state.crtEffect !== false;
      cbCrt.onchange = () => {
        state.crtEffect = cbCrt.checked;
        save();
        applyChrome();
      };
      labCrt.append(cbCrt, el("span", null, "Enable CRT screen effect"));
      rCrt.appendChild(labCrt);
      fsLook.appendChild(rCrt);
      fsLook.appendChild(el("div", "hint", "Adds scanlines, phosphor texture, glass shading and a very subtle flicker."));
      box.appendChild(fsLook);
      const fsWall = el("fieldset");
      fsWall.appendChild(el("legend", null, "Wallpaper"));
      fsWall.appendChild(el("div", "hint", "Choose an image or a solid colour:"));
      const grid = el("div", "wallpaper-grid");
      const solidButtons = [];
      SOLID_WALLPAPER_PRESETS.forEach((p) => {
        const b = el("button", "wallpaper-choice");
        const swatch = el("div", "wallpaper-swatch");
        swatch.style.background = p.color;
        swatch.setAttribute("aria-hidden", "true");
        b.append(swatch, el("span", null, p.name));
        b.title = `Use ${p.name} solid colour`;
        b.onclick = () => {
          state.wallpaper = "";
          state.desktopColor = p.color;
          iw.value = "";
          save();
          applyChrome();
          refreshWallpaperControls();
        };
        solidButtons.push({ button: b, preset: p });
        grid.appendChild(b);
      });
      const presetButtons = [];
      WALLPAPER_PRESETS.forEach((p) => {
        const b = el("button", "wallpaper-choice");
        const img = el("img");
        img.src = p.src;
        img.alt = "";
        b.append(img, el("span", null, p.name));
        b.title = "Use " + p.name;
        b.onclick = () => {
          state.wallpaper = p.src;
          state.wallpaperMode = p.mode;
          state.wallpaperSize = p.size;
          state.wallpaperFade = 100;
          state.desktopColor = p.color;
          iw.value = p.src;
          save();
          applyChrome();
          refreshWallpaperControls();
        };
        presetButtons.push({ button: b, preset: p });
        grid.appendChild(b);
      });
      fsWall.appendChild(grid);
      const st1 = el("div", "hint");
      const rw1 = el("div", "row");
      rw1.appendChild(el("span", null, "Custom:"));
      const iw = el("input");
      iw.type = "text";
      iw.value = state.wallpaper || "";
      iw.style.flex = "1";
      iw.style.minWidth = "180px";
      iw.placeholder = "file beside index.html, or an image URL";
      const preview = el("img");
      preview.alt = "Current wallpaper preview";
      Object.assign(preview.style, { width: "64px", height: "42px", objectFit: "cover", background: "var(--desktop)", border: "1px solid #808080" });
      rw1.append(iw, preview);
      fsWall.appendChild(rw1);
      const modeRadios = [];
      const rw2 = el("div", "row");
      rw2.appendChild(el("span", null, "Display:"));
      [["fit", "Fit"], ["center", "Centre"], ["tile", "Tile"], ["stretch", "Fill screen"]].forEach(([v, lbl]) => {
        const lab = el("label");
        const r = el("input");
        r.type = "radio";
        r.name = "wallmode";
        r.checked = state.wallpaperMode === v;
        r.onchange = () => {
          state.wallpaperMode = v;
          save();
          applyWallpaper();
        };
        modeRadios.push({ input: r, value: v });
        lab.append(r, el("span", null, lbl));
        rw2.appendChild(lab);
      });
      fsWall.appendChild(rw2);
      const rwS = el("div", "row");
      rwS.appendChild(el("span", null, "Size:"));
      const sz = el("input");
      sz.type = "range";
      sz.min = "10";
      sz.max = "100";
      sz.step = "5";
      sz.value = String(state.wallpaperSize);
      sz.style.flex = "1";
      const szv = el("span", null, state.wallpaperSize + "%");
      szv.style.minWidth = "34px";
      sz.oninput = () => {
        state.wallpaperSize = Number(sz.value);
        szv.textContent = sz.value + "%";
        save();
        applyWallpaper();
      };
      sz.title = "Applies to Fit";
      rwS.append(sz, szv);
      fsWall.appendChild(rwS);
      const rw3 = el("div", "row");
      rw3.appendChild(el("span", null, "Strength:"));
      const sl = el("input");
      sl.type = "range";
      sl.min = "0";
      sl.max = "100";
      sl.step = "5";
      sl.value = String(state.wallpaperFade);
      sl.style.flex = "1";
      const slv = el("span", null, state.wallpaperFade + "%");
      slv.style.minWidth = "34px";
      sl.oninput = () => {
        state.wallpaperFade = Number(sl.value);
        slv.textContent = sl.value + "%";
        save();
        applyWallpaper();
      };
      rw3.append(sl, slv);
      fsWall.appendChild(rw3);
      const refreshWallpaperControls = () => {
        preview.style.background = state.desktopColor;
        if (state.wallpaper) {
          preview.style.display = "";
          preview.src = state.wallpaper;
        } else preview.style.display = "none";
        modeRadios.forEach((x) => {
          x.input.checked = state.wallpaperMode === x.value;
        });
        sz.value = String(state.wallpaperSize);
        szv.textContent = sz.value + "%";
        sl.value = String(state.wallpaperFade);
        slv.textContent = sl.value + "%";
        presetButtons.forEach((x) => {
          const selected = state.wallpaper === x.preset.src;
          x.button.classList.toggle("selected", selected);
          x.button.setAttribute("aria-pressed", selected ? "true" : "false");
        });
        solidButtons.forEach((x) => {
          const selected = !state.wallpaper && state.desktopColor.toLowerCase() === x.preset.color.toLowerCase();
          x.button.classList.toggle("selected", selected);
          x.button.setAttribute("aria-pressed", selected ? "true" : "false");
        });
        st1.textContent = "You can also use a file in the MiniOS folder or paste an image URL.";
      };
      const syncWall = () => {
        state.wallpaper = iw.value.trim();
        save();
        applyWallpaper();
        refreshWallpaperControls();
      };
      iw.oninput = syncWall;
      preview.onload = () => {
        st1.textContent = "You can also use a file in the MiniOS folder or paste an image URL.";
      };
      preview.onerror = () => {
        st1.textContent = "That image did not load \u2014 check the file name.";
      };
      const bNone = el("button", null, "Use desktop colour only");
      bNone.onclick = () => {
        iw.value = "";
        syncWall();
      };
      const rw4 = el("div", "row");
      rw4.appendChild(bNone);
      fsWall.append(rw4, st1);
      box.appendChild(fsWall);
      refreshWallpaperControls();
      const fsData = el("fieldset");
      fsData.appendChild(el("legend", null, "Your data"));
      const r5 = el("div", "row");
      const bExp = el("button", null, "Export\u2026");
      bExp.onclick = () => openNotepad("__export__", JSON.stringify({ fs: state.fs, notes: state.notes, npp: state.npp, coto: state.coto }, null, 2), "Export.json");
      const bImp = el("button", null, "Import\u2026");
      bImp.onclick = async () => {
        const r = await dialog({ title: "Import", fields: [{ key: "json", label: "Paste an exported JSON:", value: "", type: "textarea" }] });
        if (!r || !r.json.trim()) return;
        try {
          const data = JSON.parse(r.json);
          if (!data.fs) throw new Error("No 'fs' in that JSON.");
          validateTree(data.fs);
          if (data.notes && (typeof data.notes !== "object" || Array.isArray(data.notes) || Object.values(data.notes).some((text) => typeof text !== "string"))) throw Error("Invalid notes.");
          if (data.npp && typeof data.npp.text !== "string") throw Error("Invalid editor document.");
          if (data.coto && typeof data.coto.source !== "string") throw Error("Invalid Coto source.");
          if (!await ask("Replace the current folders and included documents with this backup? Open MiniOS windows will close.", "Import")) return;
          wins.slice().filter((other) => other !== w).forEach((other) => other.close());
          state.fs = data.fs;
          if (data.notes) state.notes = data.notes;
          if (data.npp) state.npp = data.npp;
          if (data.coto) {
            const accent = ["orbit", "coral", "mint"].includes(data.coto.accent) ? data.coto.accent : state.coto.accent;
            const captures = Array.isArray(data.coto.captures) ? data.coto.captures : state.coto.captures;
            state.coto = { ...state.coto, ...data.coto, accent, captures };
          }
          reindex();
          refreshAll();
          clearTimeout(saveTimer);
          saveTimer = null;
          try {
            await stateStore.save(state);
          } catch (error) {
            void say("Import could not be saved. " + error.message, "Storage");
            return;
          }
          say("Import complete.", "Import");
        } catch (e) {
          say("That JSON could not be read:\n" + e.message, "Import failed");
        }
      };
      const bBook = el("button", null, "Import browser bookmarks\u2026");
      bBook.style.minWidth = "0";
      bBook.onclick = () => importBookmarks(state.fs);
      r5.append(bExp, bImp);
      const rBook = el("div", "row");
      rBook.appendChild(bBook);
      fsData.append(r5, rBook);
      const r6 = el("div", "row");
      const bReset = el("button", null, "Reset everything");
      bReset.onclick = async () => {
        if (await ask("Erase all folders, bookmarks, notes and settings?", `Reset ${activeTheme.shortName}`)) {
          await wipe();
        }
      };
      r6.appendChild(bReset);
      fsData.appendChild(r6);
      box.appendChild(fsData);
      const foot = el("div", "row");
      foot.style.justifyContent = "flex-end";
      const bOk = el("button", null, "OK");
      bOk.onclick = () => w.close();
      foot.appendChild(bOk);
      box.appendChild(foot);
      w.body.appendChild(box);
      return w;
    }
    cmd("import-html", "Paste an exported bookmarks.html", async (S) => {
      const n = await importFromPaste(S.cwd);
      if (n == null) {
        S.text("Cancelled.", "dim");
        return;
      }
      S.text("Imported " + n + " bookmark(s) into " + pathString(S.cwd, "win"), "ok");
    });
    cmd("import-browser import", "Import this browser's own bookmarks", (S) => {
      if (!AS_EXT) {
        S.text("Only the installed extension can read the browser's bookmarks.", "warn");
        S.out('Run <span class="hd">import-html</span> to paste an export instead.', "dim");
        return;
      }
      if (bookmarksApi()) {
        importFromBrowser(S.cwd).then((n) => S.text("Imported " + n + " bookmark(s) into " + pathString(S.cwd, "win"), "ok"));
        return;
      }
      S.text("Permission needed. Settings \u2192 Import browser bookmarks\u2026 asks for it (a click is required).", "warn");
      openSettings();
    });
    function importNetscape(html, into) {
      const doc = new DOMParser().parseFromString(html, "text/html");
      let n = 0;
      function walkDL(dl, folder) {
        Array.from(dl.children).forEach((child) => {
          if (child.tagName !== "DT") return;
          const h3 = child.querySelector(":scope > H3");
          const a = child.querySelector(":scope > A");
          if (h3) {
            const sub = F(h3.textContent.trim() || "Folder", []);
            folder.children = folder.children || [];
            sub.name = uniqueName(folder, sub.name);
            folder.children.push(sub);
            const inner = child.querySelector(":scope > DL");
            if (inner) walkDL(inner, sub);
          } else if (a) {
            const href = (a.getAttribute("href") || "").trim();
            if (!/^[a-z][a-z0-9+.-]*:/i.test(href)) return;
            const node = L(a.textContent.trim() || href, href);
            folder.children = folder.children || [];
            node.name = uniqueName(folder, node.name);
            folder.children.push(node);
            n++;
          }
        });
      }
      doc.querySelectorAll("body > dl, body > DL").forEach((dl) => walkDL(dl, into));
      if (!n) {
        doc.querySelectorAll("a[href]").forEach((a) => {
          const href = (a.getAttribute("href") || "").trim();
          if (!/^[a-z][a-z0-9+.-]*:/i.test(href)) return;
          const node = L(a.textContent.trim() || href, href);
          node.name = uniqueName(into, node.name);
          (into.children = into.children || []).push(node);
          n++;
        });
      }
      reindex();
      save();
      return n;
    }
    const bookmarksApi = () => typeof chrome !== "undefined" && chrome.bookmarks ? chrome.bookmarks : null;
    async function importFromPaste(into) {
      const r = await dialog({
        title: "Import bookmarks.html",
        message: AS_EXT ? `${activeTheme.shortName} can read your bookmarks directly if you grant it permission \u2014 click \u201CImport browser bookmarks\u2026\u201D again and accept the browser's prompt.

Or do it by hand: bookmark manager (Ctrl+Shift+O) \u2192 \u22EE \u2192 Export bookmarks, open the saved file in a text editor, and paste it here.` : "As a plain file this page cannot read your bookmarks. Export them from the browser (Ctrl+Shift+O \u2192 \u22EE \u2192 Export bookmarks), open the saved file in a text editor, then paste everything here.",
        fields: [{ key: "html", label: "bookmarks.html contents:", value: "", type: "textarea" }]
      });
      if (!r || !r.html.trim()) return null;
      const n = importNetscape(r.html, into);
      refreshAll();
      return n;
    }
    function importFromBrowser(into) {
      return new Promise((resolve2) => {
        const api = bookmarksApi();
        if (!api) return resolve2(null);
        api.getTree((roots) => {
          const box = F("Browser bookmarks", []);
          let n = 0;
          (function walk(nodes, folder) {
            (nodes || []).forEach((nd) => {
              if (nd.children) {
                const sub = F((nd.title || "").trim() || "Folder", []);
                walk(nd.children, sub);
                if (sub.children.length) {
                  sub.name = uniqueName(folder, sub.name);
                  folder.children.push(sub);
                }
              } else if (nd.url && /^https?:/i.test(nd.url)) {
                const l = L((nd.title || "").trim() || nd.url, nd.url);
                l.name = uniqueName(folder, l.name);
                folder.children.push(l);
                n++;
              }
            });
          })(roots && roots[0] ? roots[0].children : roots, box);
          if (n) {
            box.name = uniqueName(into, box.name);
            (into.children = into.children || []).push(box);
            reindex();
            save();
            refreshAll();
          }
          resolve2(n);
        });
      });
    }
    function importBookmarks(into) {
      const canAsk = AS_EXT && typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.request;
      if (!canAsk) {
        importFromPaste(into).then((n) => {
          if (n != null) say("Imported " + n + " bookmark(s).", "Import bookmarks");
        });
        return;
      }
      chrome.permissions.request({ permissions: ["bookmarks"] }, (granted2) => {
        if (granted2 && bookmarksApi()) {
          importFromBrowser(into).then((n) => {
            say(n ? "Imported " + n + " bookmark(s) into a new folder called \u201CBrowser bookmarks\u201D." : "The browser reported no bookmarks to import.", "Import bookmarks");
          });
          return;
        }
        importFromPaste(into).then((n) => {
          if (n != null) say("Imported " + n + " bookmark(s).", "Import bookmarks");
        });
      });
    }
    function openHelp() {
      const ex = wins.find((w2) => w2.kind === "help");
      if (ex) {
        focusWin(ex);
        return;
      }
      const w = makeWindow({ title: `Read Me \u2014 ${activeTheme.shortName}`, icon: ICONS.help, kind: "help", w: 600, h: 440 });
      const box = el("div", "fields in");
      box.style.background = "#fff";
      box.style.userSelect = "text";
      box.innerHTML = `
    <h2 style="margin:0 0 6px;font-size:15px">${esc(activeTheme.shortName)}</h2>
    <div class="hint" style="margin-bottom:10px">A new tab page that behaves like a small classic desktop. Switch between Windows 95, Mac OS 9, and OS/Coto without changing your folders, notes, or apps.</div>
    <fieldset><legend>OS/Coto</legend>
      <div class="hint">
        A third desktop style: the flat workplace shell of OS/2 with the clutter taken out \u2014 square windows, one thin
        border, no bevels, and a single root instead of drive letters.<br>
        Its layout is the point: <kbd>/System</kbd> immutable core \xB7 <kbd>/Software</kbd> self-contained bundles \xB7
        <kbd>/Users</kbd> sandboxed profiles \xB7 <kbd>/Drives</kbd> named mounts \xB7 <kbd>/Config</kbd> plain-text settings.<br>
        No registry, no <kbd>C:\\</kbd>, no <kbd>/etc</kbd> or <kbd>/var</kbd>, and no app scattered across three directories.<br><br>
        <b>What it keeps from Warp 4:</b><br>
        \u2022 <b>Workplace Shell objects</b> \u2014 a bundle is an object with methods, properties and state; dropping data on an
        app hands over a capability, brokered, rather than a file path. <kbd>layout objects</kbd><br>
        \u2022 <b>VM/Coto containment</b> \u2014 Warp preempted CPU time, this preempts memory and capability access too, so a
        bad bundle dies inside its own <kbd>.vmcoto</kbd> container. <kbd>layout vm</kbd><br>
        \u2022 <b>A native runtime</b> \u2014 Warp shipped Java as a first-class citizen; here the Coto Ecosystem <i>is</i> the
        language of the OS. <kbd>layout runtime</kbd><br>
        \u2022 <b>Bundle-aware storage</b> \u2014 HPFS's speed and resilience, aimed at whole bundles, with atomic sandbox
        writes. <kbd>layout fs</kbd><br><br>
        <b>Its desktop:</b> a status strip of live panels over a menu bar carrying nine workspaces, and a launch dock
        in place of a taskbar. Windows belong to the workspace they opened on; the <i>Windows</i> menu lists whatever is
        on this one. Maximise a window and the strip folds down to the mark and the menu bar.<br><br>
        Switch with <kbd>theme oscoto</kbd> or Settings \u2192 Desktop style; open Coto Shell and type <kbd>layout</kbd> for the tree,
        <kbd>layout all</kbd> for everything. The design notes describe the OS/Coto concept \u2014 this page only borrows its look.
      </div>
    </fieldset>
    <fieldset><legend>Desktop</legend>
      <div class="hint">
        \u2022 <b>Double-click</b> a folder to open a window; double-click a shortcut to go there.<br>
        \u2022 <b>Right-click</b> the desktop or inside a folder for <i>New Folder</i> / <i>New Shortcut</i>.<br>
        \u2022 <b>Drag</b> icons anywhere; drag items in a folder window onto another folder to move them.<br>
        \u2022 <b>MiniOS Today</b> keeps your daily folder and scratch pad close; hide or restore it in Settings.<br>
        \u2022 The <b>CRT screen effect</b> can be switched on or off under Settings \u2192 Appearance.<br>
        \u2022 Original <b>retro system sounds</b> can be muted, previewed, or adjusted under Settings \u2192 System sounds.<br>
        \u2022 <b>MiniEditor</b> adds line numbers, open/download, find and replace, language modes, word wrap and an autosaved document.<br>
        \u2022 Right-click any item for Rename, Move, Delete, Properties.
      </div>
    </fieldset>
    <fieldset><legend>Terminal</legend>
      <div class="hint">
        Pick your shell in Settings, or type <kbd>shell dos</kbd> / <kbd>shell bash</kbd> / <kbd>shell zsh</kbd> / <kbd>shell powershell</kbd> / <kbd>shell coto</kbd>.<br><br>
        Use <kbd>dir</kbd> in MS-DOS Prompt. Open <kbd>shell coto</kbd> for the examples below.<br>
        <kbd>list |&gt; count</kbd> counts local objects. <kbd>tabs</kbd> lists live IDs and <kbd>switch ID</kbd> activates a tab after you enable Windows &amp; Tabs.<br>
        <b>Coto subsystem:</b> <kbd>guide</kbd> <kbd>guide structure</kbd> <kbd>coto open</kbd> <kbd>coto edit</kbd> <kbd>coto check</kbd> <kbd>coto run</kbd> <kbd>coto build</kbd> <kbd>coto copyright</kbd><br>
        Coto Shell blends Bash flow with PowerShell verbs and structured output. Try <kbd>aliases</kbd>, <kbd>ls | grep dev</kbd>, or <kbd>Get-ChildItem | Where-Object type=folder</kbd>.<br>
        The searchable <b>Coto Standard Library</b> lives inside MiniEditor; press <kbd>F1</kbd> to learn Markdown data cards, qualified fields, Spanglish-Latin aliases, types, functions, and formulas. Try <kbd>guide open data-cards</kbd> or <kbd>guide open spanglish</kbd> in Coto Shell.<br>
        The integrated compiler executes the matching browser-hosted subset. Backend-only and roadmap syntax are labeled instead of simulated.<br>
        <b>${esc(COTO_COPYRIGHT)}</b><br><br>
        <b>Getting around:</b> <kbd>ls</kbd> <kbd>cd Dev</kbd> <kbd>cd ..</kbd> <kbd>pwd</kbd> <kbd>tree</kbd><br>
        <b>Using links:</b> <kbd>open github</kbd> <kbd>cat github</kbd> <kbd>grep hacker</kbd> <kbd>search rust traits</kbd><br>
        <b>Editing:</b> <kbd>mkdir Recipes</kbd> <kbd>add Docs docs.claude.com</kbd> <kbd>mv old new</kbd> <kbd>rm -r Old</kbd><br>
        <b>Looks:</b> <kbd>wallpaper logo fit 45%</kbd> <kbd>wallpaper none</kbd> <kbd>wallpaper tile</kbd><br>
        <b>Extras:</b> <kbd>coto</kbd> <kbd>layout</kbd> <kbd>sound test</kbd> <kbd>neofetch</kbd> <kbd>history</kbd> <kbd>notepad</kbd> <kbd>minieditor</kbd> <kbd>export</kbd> <kbd>import-browser</kbd> <kbd>help</kbd><br><br>
        PowerShell names work too \u2014 <kbd>Get-ChildItem</kbd>, <kbd>Set-Location</kbd>, <kbd>Remove-Item</kbd>, <kbd>cls</kbd>.
        In Coto Shell, Right Arrow accepts a suggestion and Enter runs the buffer. <kbd>Tab</kbd> completes, <kbd>\u2191</kbd>/<kbd>\u2193</kbd> walks history, <kbd>Ctrl+L</kbd> clears.
      </div>
    </fieldset>
    <fieldset><legend>Shortcuts</legend>
      <div class="hint">
        ${AS_EXT ? `<b>Click the desktop once first.</b> A new tab opens with the cursor in the browser's address bar, so
        keystrokes go there, not here \u2014 that is the browser's behaviour and a page cannot take the focus back.<br><br>` : ``}
        <kbd>Ctrl</kbd>+<kbd>\`</kbd> new terminal \xB7 <kbd>Ctrl</kbd>+<kbd>K</kbd> focus search \xB7 <kbd>Ctrl</kbd>+<kbd>E</kbd> ${esc(activeTheme.computerName)} \xB7
        <kbd>Esc</kbd> close menus \xB7 <kbd>F2</kbd> settings
      </div>
    </fieldset>
    <fieldset><legend>${AS_EXT ? "Where this is running" : "Make this your new tab and home page"}</legend>
      <div class="hint" id="helpwhere"></div>
    </fieldset>`;
      const where = box.querySelector("#helpwhere");
      const here = location.href.replace(/#.*$/, "");
      if (AS_EXT) {
        where.innerHTML = `Loaded as the <b>${esc(activeTheme.shortName)}</b> extension, so it already replaces <b>every new tab</b>.<br><br>To use it for the <b>Home button</b> and on <b>startup</b> too, paste this address into those settings:<br><code style="user-select:all">${esc(here)}</code><br><br><b>Edge:</b> Settings \u2192 Start, home, and new tabs.  <b>Chrome / Brave:</b> Settings \u2192 On startup, and Appearance \u2192 Show home button.<br><br>Not shown on <b>incognito</b> new tabs \u2014 browsers always use their own page there.<br><br>Your folders live in this extension's storage, which survives browser restarts, browser updates, and moving the folder on disk (the extension ID is pinned in <code>manifest.json</code>). <b>Removing the extension erases it</b>, and so does loading a copy that has no <code>key</code> \u2014 keep a backup with <i>Export</i> in Settings.`;
      } else {
        where.innerHTML = `Running as a plain file, so it is <b>not</b> your new tab yet \u2014 a page can only take over the new tab as an extension. The folder this file sits in is already a loadable extension: open <code>edge://extensions</code> (or <code>chrome://extensions</code>), turn on <b>Developer mode</b>, click <b>Load unpacked</b>, and pick that folder.<br><br>For the Home button and startup pages, paste this address:<br><code style="user-select:all">${esc(here)}</code><br><b>Edge:</b> Settings \u2192 Start, home, and new tabs.  <b>Chrome / Brave:</b> Settings \u2192 On startup, and Appearance \u2192 Show home button.<br><br>Anything you add is stored per address, so the file and the extension keep <b>separate</b> sets. If you build folders here and then install the extension, carry them over with <i>Export</i> here and <i>Import</i> there.`;
      }
      w.body.appendChild(box);
      return w;
    }
    function launchShell(value) {
      const name = value.toLowerCase();
      const profile = ["cmd", "command", "command.com"].includes(name) ? "dos" : name === "cs" ? "coto" : name;
      if (name === "navigator" || name === "mini navigator") {
        openNavigator();
        return true;
      }
      if (!Object.hasOwn(SHELLS, profile)) return false;
      openTerminal(profile);
      return true;
    }
    async function runDialog() {
      const r = await dialog({
        title: "Run",
        msgIcon: ICONS.run,
        message: `Type a command, a bookmark name or an address, and ${activeTheme.shortName} will open it.`,
        fields: [{ key: "cmd", label: "Open:", value: "" }]
      });
      if (!r || !r.cmd.trim()) return;
      const v = r.cmd.trim();
      const n = resolve(v, state.fs);
      if (n) return openNode(n);
      if (launchShell(v)) return;
      if (looksLikeUrl(v)) return go(v);
      const S = openTerminal();
      try {
        await runCommand(S, v);
      } catch (e) {
        S.text(String(e), "err");
      }
      S.refreshPrompt();
    }
    function focusOmni() {
      if (!state.showOmni) {
        void runDialog();
        return;
      }
      const query = $("#q");
      query.focus();
      query.select();
    }
    function buildStart() {
      const list = $("#startlist");
      list.innerHTML = "";
      const mkItem = (label, icon, action, sub) => {
        const d = el("div", "mi");
        const i = el("img");
        i.src = icon;
        i.alt = "";
        d.append(i, el("span", null, label));
        if (sub) {
          d.appendChild(el("span", "arrow", "\u25B6"));
          const s = el("div", "submenu out");
          sub(s);
          d.setAttribute("aria-haspopup", "menu");
          d.onmouseenter = () => placeSubmenu(d, s);
          d.appendChild(s);
        } else if (action) {
          d.onclick = () => {
            playSystemSound("click");
            hideMenus();
            action();
          };
        }
        return d;
      };
      list.appendChild(mkItem("Mini Navigator", navigatorIcon, openNavigator));
      list.appendChild(mkItem(activeTheme.menu.applications, ICONS.computer, null, (s) => {
        [
          ["MS-DOS Prompt", ICONS.terminal, () => openTerminal("dos")],
          ["Terminal \u2014 PowerShell", ICONS.terminal, () => openTerminal("powershell")],
          ["Terminal \u2014 Bash", ICONS.bash, () => openTerminal("bash")],
          ["Terminal \u2014 Zsh", ICONS.zsh, () => openTerminal("zsh")],
          ["Coto Shell (CS)", ICONS.cotosh, () => openTerminal("coto")],
          ["Notepad", ICONS.notepad, () => openNotepad("welcome")],
          ["MiniEditor", ICONS.npp, () => openMiniEditor()],
          ["Coto Standard Library \u2014 MiniEditor", ICONS.coto, () => openMiniEditor({ coto: true, guide: true })],
          [activeTheme.computerName, ICONS.computer, () => openExplorer(state.fs)]
        ].forEach(([l, ic, a]) => s.appendChild(mkItem(l, ic, a)));
      }));
      list.appendChild(mkItem(activeTheme.menu.favorites, ICONS.folder, null, (s) => {
        const kids = state.fs.children || [];
        if (!kids.length) s.appendChild(mkItem("(empty)", ICONS.folder, null));
        kids.forEach((n) => {
          if (isFolder(n)) {
            s.appendChild(mkItem(n.name, ICONS.folder, null, (s2) => {
              const items = n.children || [];
              if (!items.length) s2.appendChild(mkItem("(empty)", ICONS.link, null));
              items.forEach((c) => s2.appendChild(mkItem(c.name, iconFor(c), () => openNode(c))));
            }));
          } else s.appendChild(mkItem(n.name, ICONS.link, () => go(n.url)));
        });
      }));
      list.appendChild(mkItem(activeTheme.menu.settings, ICONS.settings, () => openSettings()));
      list.appendChild(mkItem("Find\u2026", ICONS.find, () => browserView("find")));
      list.appendChild(mkItem("MiniOS Today", ICONS.computer, showToday));
      list.appendChild(mkItem("Restart MiniOS\u2026", ICONS.run, restartMiniOS));
      list.appendChild(mkItem("Help", ICONS.help, () => openHelp()));
      list.appendChild(mkItem("Run\u2026", ICONS.run, () => {
        void runDialog();
      }));
      list.appendChild(el("div", "mdiv"));
      list.appendChild(mkItem(activeTheme.menu.shutdown, ICONS.shutdown, async () => {
        if (await ask(`Are you sure you want to shut down ${activeTheme.shortName}?`, activeTheme.menu.shutdown.replace("\u2026", ""))) {
          playSystemSound("shutdown");
          $("#shutdown").classList.add("open");
        }
      }));
    }
    function openLauncherMenu() {
      const m = $("#startmenu");
      buildStart();
      m.classList.add("open");
      focusMenu($("#startlist"));
      $("#start").classList.add("pressed");
    }
    $("#start").onclick = (e) => {
      e.stopPropagation();
      playSystemSound("click");
      if ($("#startmenu").classList.contains("open")) {
        hideMenus();
        return;
      }
      openLauncherMenu();
    };
    function cotoMenuEntries(name) {
      if (name === "file") return [
        ...newItemsMenu(state.fs),
        "-",
        { label: "Mini Navigator", action: openNavigator },
        { label: "Open File Manager", action: () => openExplorer(state.fs) },
        { label: "Open Terminal", action: () => openTerminal() },
        "-",
        { label: "Run\u2026", action: () => {
          void runDialog();
        } }
      ];
      if (name === "edit") return [
        { label: "Scratch Pad", action: () => openNotepad("welcome") },
        { label: "Text Editor", action: () => openMiniEditor() },
        "-",
        { label: "Find\u2026", action: () => browserView("find") },
        { label: "Line up objects", action: () => {
          state.iconPos = {};
          save();
          renderIcons();
        } }
      ];
      if (name === "view") return [
        { label: state.showOmni ? "Hide search bar" : "Show search bar", action: () => {
          state.showOmni = !state.showOmni;
          save();
          applyChrome();
          renderIcons();
        } },
        { label: todayVisible ? "Hide MiniOS Today" : "Show MiniOS Today", action: () => {
          todayVisible = !todayVisible;
          applyChrome();
        } },
        { label: state.crtEffect !== false ? "Turn CRT effect off" : "Turn CRT effect on", action: () => {
          state.crtEffect = state.crtEffect === false;
          save();
          applyChrome();
        } },
        "-",
        { label: "Desktop style\u2026", action: () => openSettings() }
      ];
      if (name === "go") {
        const entries = [{ label: activeTheme.computerName, action: () => openExplorer(state.fs) }, "-"];
        const kids = state.fs.children || [];
        if (!kids.length) entries.push({ label: "(no objects yet)", disabled: true });
        kids.forEach((n) => entries.push({ label: n.name, action: () => openNode(n) }));
        return entries;
      }
      if (name === "help") return [
        { label: "Read Me", action: () => openHelp() },
        { label: "Coto Guide", action: () => openMiniEditor({ coto: true, guide: true }) },
        "-",
        { label: "Terminal help", action: () => {
          const S = openTerminal();
          setTimeout(() => {
            S.out("");
            runCommand(S, "help");
            S.refreshPrompt();
          }, 60);
        } }
      ];
      return [];
    }
    $("#shutdown").onclick = () => {
      playSystemSound("open");
      $("#shutdown").classList.remove("open");
    };
    $("#omniform").addEventListener("submit", (e) => {
      e.preventDefault();
      const query = $("#q");
      const v = query.value.trim();
      if (!v) return;
      if (state.appearance === "win95" && launchShell(v)) {
        query.value = "";
        return;
      }
      if (looksLikeUrl(v)) return go(v);
      const n = resolve(v, state.fs);
      if (n) {
        openNode(n);
        query.value = "";
        return;
      }
      go(searchUrl(v));
    });
    $("#omniterm").onclick = () => openTerminal();
    const TODAY_TIPS = [
      "Start typing anywhere on the desktop to search.",
      "Double-click a folder to browse your favorite places.",
      "Press Ctrl+` to open a terminal in a flash.",
      "Right-click the desktop to add a folder or shortcut.",
      "Use Ctrl+E to open My Computer from anywhere.",
      "Your Scratch Pad is saved automatically in this browser.",
      "Choose a default terminal in Settings or Control Panels."
    ];
    const TIPS_PER_DAY = 3;
    const WEEKDAY_STATUS = [
      "Sunday pace. Take it easy.",
      "Monday reset. A fresh week begins.",
      "Tuesday momentum is building.",
      "Wednesday \u2014 halfway through.",
      "Thursday. The weekend is in sight.",
      "Friday finish line.",
      "Saturday mode. No rush."
    ];
    function displayName(name) {
      const clean = String(name || "friend").replace(/[._-]+/g, " ").trim();
      return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "Friend";
    }
    function dayOfYear(d) {
      return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
    }
    function isoWeek(d) {
      const u = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const weekday = u.getUTCDay() || 7;
      u.setUTCDate(u.getUTCDate() + 4 - weekday);
      const yearStart = new Date(Date.UTC(u.getUTCFullYear(), 0, 1));
      return Math.ceil(((u.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
    }
    function updateToday(d) {
      const h = d.getHours();
      const greeting = h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
      const year = d.getFullYear();
      const todayNumber = dayOfYear(d);
      const daysThisYear = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
      const yearPercent = Math.round(todayNumber / daysThisYear * 100);
      const tomorrow = new Date(year, d.getMonth(), d.getDate() + 1);
      $("#today-greeting").textContent = greeting + ", " + displayName(state.user) + ".";
      $("#today-cal-weekday").textContent = d.toLocaleDateString(void 0, { weekday: "short" });
      $("#today-cal-day").textContent = String(d.getDate());
      $("#today-date").textContent = d.toLocaleDateString(void 0, { month: "long", year: "numeric" });
      $("#today-week").textContent = "Week " + isoWeek(d) + " \xB7 Day " + todayNumber + " of " + daysThisYear;
      $("#today-tomorrow").textContent = "Tomorrow: " + tomorrow.toLocaleDateString(void 0, { weekday: "short", month: "short", day: "numeric" });
      $("#today-year-label").textContent = String(year);
      $("#today-year-progress").style.width = yearPercent + "%";
      $("#today-year-percent").textContent = yearPercent + "%";
      $("#today-status-text").textContent = WEEKDAY_STATUS[d.getDay()];
      const firstTip = (todayNumber - 1) * TIPS_PER_DAY % TODAY_TIPS.length;
      $("#today-tips").replaceChildren(...Array.from({ length: TIPS_PER_DAY }, (_, i) => {
        const item = document.createElement("li");
        item.textContent = TODAY_TIPS[(firstTip + i) % TODAY_TIPS.length];
        return item;
      }));
    }
    function showToday() {
      todayVisible = true;
      applyChrome();
    }
    $("#today-close").onclick = () => {
      todayVisible = false;
      applyChrome();
    };
    $("#resume").onclick = browserAction(resumeTab);
    $("#reopen").onclick = browserAction(reopenTab);
    $("#find").onclick = () => browserView("find", $("#q").value);
    $("#today-start").onchange = () => {
      state.showToday = $("#today-start").checked;
      const setting = document.querySelector("#startup-setting");
      if (setting) setting.checked = state.showToday;
      save();
    };
    $("#today-daily").onclick = () => {
      const daily = findChild(state.fs, "Daily");
      openExplorer(isFolder(daily) ? daily : state.fs);
    };
    $("#today-note").onclick = () => openNotepad("welcome");
    const CLOCK_MINUTE_MS = 6e4;
    let clockFormatKey = "";
    let clockFormats = null;
    let clockTimer;
    function activeTimeZone() {
      if (!state.timeZone || state.timeZone === "local") return void 0;
      try {
        new Intl.DateTimeFormat(void 0, { timeZone: state.timeZone }).format();
        return state.timeZone;
      } catch {
        return void 0;
      }
    }
    function getClockFormats() {
      const timeZone = activeTimeZone();
      const hourCycle = state.timeFormat === "24" ? "h23" : "h12";
      const key = `${timeZone || "local"}|${hourCycle}`;
      if (clockFormats && clockFormatKey === key) return clockFormats;
      const zoneOptions = timeZone ? { timeZone } : {};
      clockFormatKey = key;
      clockFormats = {
        time: new Intl.DateTimeFormat(void 0, { ...zoneOptions, hour: "numeric", minute: "2-digit", hourCycle }),
        date: new Intl.DateTimeFormat(void 0, { ...zoneOptions, month: "numeric", day: "numeric", year: "2-digit" }),
        dateLong: new Intl.DateTimeFormat(void 0, { ...zoneOptions, weekday: "long", month: "long", day: "numeric", year: "numeric" }),
        label: new Intl.DateTimeFormat(void 0, { ...zoneOptions, weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hourCycle, timeZoneName: "short" }),
        calendarParts: new Intl.DateTimeFormat("en-US", { ...zoneOptions, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
      };
      return clockFormats;
    }
    function calendarDateForClock(now) {
      if (!activeTimeZone()) return now;
      const parts = Object.fromEntries(getClockFormats().calendarParts.formatToParts(now).map((part) => [part.type, part.value]));
      return new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
    }
    function clockLabel(now) {
      return getClockFormats().label.format(now).replace(/[\u00a0\u202f]/g, " ");
    }
    function clock() {
      const d = /* @__PURE__ */ new Date();
      const formats = getClockFormats();
      const label = clockLabel(d);
      const clockElement = $("#clock");
      const dateElement = $("#tray-date");
      clockElement.textContent = formats.time.format(d).replace(/[\u00a0\u202f]/g, " ");
      dateElement.textContent = formats.date.format(d);
      clockElement.title = label;
      dateElement.title = label;
      $("#tray-time").title = label;
      $("#tray-time").setAttribute("aria-label", label);
      updateToday(calendarDateForClock(d));
      cotoShell?.setClock({
        time: clockElement.textContent,
        /* FRIDAY, AUGUST 20 2026 — the panel drops the comma before the year */
        date: formats.dateLong.format(d).replace(/,\s*(\d{4})$/, " $1").toUpperCase(),
        label
      });
    }
    function scheduleClock() {
      if (clockTimer !== void 0) window.clearTimeout(clockTimer);
      clock();
      if (document.hidden) {
        clockTimer = void 0;
        return;
      }
      const untilNextMinute = CLOCK_MINUTE_MS - Date.now() % CLOCK_MINUTE_MS;
      clockTimer = window.setTimeout(scheduleClock, untilNextMinute + 25);
    }
    scheduleClock();
    window.addEventListener("focus", scheduleClock);
    document.addEventListener("visibilitychange", scheduleClock);
    const WALL_MODES = {
      /* fit scales to a share of the desktop height, keeping the aspect ratio */
      fit: {
        size: () => "auto " + Math.max(5, Math.min(100, Number(state.wallpaperSize) || 45)) + "%",
        repeat: "no-repeat",
        position: "center center",
        sized: true
      },
      center: { size: "auto", repeat: "no-repeat", position: "center center" },
      tile: { size: "auto", repeat: "repeat", position: "left top" },
      stretch: { size: "cover", repeat: "no-repeat", position: "center center" }
    };
    function rgba(hex, a) {
      const h = String(hex).replace("#", "");
      const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
      return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a.toFixed(3) + ")";
    }
    function applyWallpaper() {
      const d = $("#desktop");
      const src = (state.wallpaper || "").trim();
      d.style.backgroundColor = state.desktopColor;
      if (!src) {
        d.style.backgroundImage = "none";
        return;
      }
      const m = WALL_MODES[state.wallpaperMode] || WALL_MODES.fit;
      const mSize = typeof m.size === "function" ? m.size() : m.size;
      const url = 'url("' + src.replace(/"/g, "%22") + '")';
      const f = Math.max(0, Math.min(100, Number(state.wallpaperFade))) / 100;
      const veil = f >= 1 ? "" : "linear-gradient(" + rgba(state.desktopColor, 1 - f) + "," + rgba(state.desktopColor, 1 - f) + ")";
      d.style.backgroundImage = veil ? veil + ", " + url : url;
      d.style.backgroundSize = veil ? "auto, " + mSize : mSize;
      d.style.backgroundRepeat = veil ? "repeat, " + m.repeat : m.repeat;
      d.style.backgroundPosition = veil ? "center, " + m.position : m.position;
    }
    function applyChrome() {
      activeTheme = themeFor(state.appearance);
      ICONS = activeTheme.icons;
      WALLPAPER_PRESETS = activeTheme.wallpapers;
      applyThemeIdentity(activeTheme);
      document.documentElement.style.setProperty("--desktop", state.desktopColor);
      document.body.classList.toggle("crt-on", state.crtEffect !== false);
      $("#shellbadge").textContent = SHELLS[state.shell].short;
      $("#shellbadge").title = "Default shell: " + SHELLS[state.shell].label;
      $("#omni").style.display = state.showOmni ? "" : "none";
      syncMacMenu();
      $("#today-start").checked = state.showToday;
      $("#today").style.display = todayVisible ? "" : "none";
      $("#omni .omni-title span").textContent = state.appearance === "win95" ? "Run" : "Go somewhere\u2026";
      const activeEngine = ENGINES[state.engine] || ENGINES.duckduckgo;
      $("#engine-label").textContent = "Search powered by " + activeEngine.name;
      const startButton = $("#start");
      const si = startButton.querySelector("img");
      const startLabel = startButton.querySelector("span");
      startButton.title = activeTheme.launcherTitle;
      startButton.setAttribute("aria-label", activeTheme.launcherTitle);
      if (startLabel) startLabel.textContent = activeTheme.launcherLabel;
      if (!si) throw new Error("The desktop launcher icon is missing.");
      si.src = ICONS.win;
      si.style.display = "";
      si.onerror = () => {
        si.style.display = "none";
      };
      const shutdownMessage = document.querySelector("#shutdown-message");
      if (shutdownMessage) shutdownMessage.textContent = activeTheme.shutdownMessage;
      cotoShell?.setActive(state.appearance === "oscoto");
      cotoShell?.refresh();
      wins.forEach(fitWindow);
      if (active?.node.classList.contains("coto-off")) focusTop();
      applyWallpaper();
    }
    function refreshWindowIcons() {
      const iconsByKind = {
        explorer: ICONS.folderOpen,
        notepad: ICONS.notepad,
        npp: ICONS.npp,
        coto: ICONS.coto,
        settings: ICONS.settings,
        help: ICONS.help
      };
      wins.forEach((w) => {
        const nextIcon = iconsByKind[w.kind];
        if (nextIcon) {
          w.icon = nextIcon;
          w.iconEl.src = nextIcon;
        }
        if (w.kind === "help") w.setTitle(`Read Me \u2014 ${activeTheme.shortName}`);
      });
      syncTasks();
    }
    function refreshAll() {
      renderIcons();
      explorers.forEach((x) => x.render());
      wins.forEach((w) => w.api.refresh?.());
    }
    function cycleShell() {
      const order = ["dos", "powershell", "bash", "zsh", "coto"];
      state.shell = order[(order.indexOf(state.shell) + 1) % order.length];
      save();
      applyChrome();
      renderIcons();
    }
    $("#shellbadge").onclick = cycleShell;
    document.addEventListener("keydown", (e) => {
      if (e.defaultPrevented || $("#modalwrap").classList.contains("open")) return;
      const typing = document.activeElement.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (e.key === "Escape") {
        hideMenus();
        return;
      }
      if (e.ctrlKey && e.key === "`") {
        e.preventDefault();
        openTerminal();
        return;
      }
      if (e.ctrlKey && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        focusOmni();
        return;
      }
      if (!typing && e.ctrlKey && (e.key === "e" || e.key === "E")) {
        e.preventDefault();
        openExplorer(state.fs);
        return;
      }
      if (e.key === "F2" && !typing) {
        e.preventDefault();
        openSettings();
        return;
      }
      if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey && /^[a-z0-9]$/i.test(e.key) && state.showOmni) {
        $("#q").focus();
      }
    });
    let rz = null;
    window.addEventListener("resize", () => {
      clearTimeout(rz);
      rz = setTimeout(renderIcons, 150);
      wins.forEach(fitWindow);
    });
    async function openingIntro() {
      if (!AS_EXT || !state.intro || document.hidden) return;
      if (performance.getEntriesByType("navigation").some((n) => n.type === "reload")) return;
      const first = await chrome.runtime.sendMessage("opening").catch(() => false);
      if (!first || document.hidden || navigator.userActivation?.hasBeenActive) return;
      showIntro(true);
    }
    function showIntro(sound) {
      if (document.querySelector(".startup")) return;
      const splash = el("div", "startup");
      const card = el("div", "startup-card");
      const logo = el("img");
      logo.src = state.appearance === "win95" ? LOGO : ICONS.computer;
      card.append(logo, el("strong", null, activeTheme.shortName), el("div", "startup-progress"), el("span", null, "Starting up\u2026"));
      splash.append(card, el("small", null, "Click or press any key to skip"));
      document.body.append(splash);
      const skip = (e) => {
        e?.preventDefault();
        e?.stopImmediatePropagation();
        splash.remove();
        document.removeEventListener("keydown", skip, true);
        document.removeEventListener("visibilitychange", skip);
      };
      splash.onclick = skip;
      document.addEventListener("keydown", skip, true);
      document.addEventListener("visibilitychange", skip);
      setTimeout(() => splash.classList.add("ready"), 1050);
      setTimeout(skip, 1450);
      if (sound && state.soundEnabled && state.soundVolume > 0) {
        const context = ensureSoundContext();
        if (context?.state === "running") renderSystemSound(context, "startup");
        else if (context) {
          const until = performance.now() + 200;
          const play = () => {
            if (!navigator.userActivation?.hasBeenActive && context.state === "running" && splash.isConnected && !document.hidden && performance.now() < until)
              renderSystemSound(context, "startup");
            context.removeEventListener("statechange", play);
          };
          context.addEventListener("statechange", play);
          setTimeout(() => context.removeEventListener("statechange", play), 200);
        }
      }
    }
    function restartMiniOS() {
      hideMenus();
      wins.slice().forEach((w) => w.close());
      todayVisible = state.showToday;
      applyChrome();
      refreshAll();
      showIntro(false);
    }
    const BOOT = Date.now();
    cotoShell = createCotoShell({
      windows: () => wins,
      activeWindow: () => active,
      focus: (w) => focusWin(w),
      appIcon: (app) => {
        if (app === "files") return ICONS.folderOpen;
        if (app === "web") return navigatorIcon;
        if (app === "notes") return ICONS.notepad;
        if (app === "terminal") return shellIcon();
        if (app === "editor") return ICONS.npp;
        return ICONS.settings;
      },
      launch: (app) => {
        if (app === "files") return openExplorer(state.fs);
        if (app === "web") return openNavigator();
        if (app === "notes") return openNotepad("welcome");
        if (app === "terminal") {
          openTerminal();
          return;
        }
        if (app === "editor") return openMiniEditor();
        openSettings();
      },
      menuEntries: cotoMenuEntries,
      showMenu: (x, y, entries) => menu(x, y, entries),
      hideMenus,
      openLauncher: openLauncherMenu,
      /* "Drivers" for a shell like this one: the command modules the terminal loaded. */
      moduleCount: () => Object.keys(COMMANDS).filter((name) => !COMMANDS[name].alias).length,
      shellBadge: () => ({ short: SHELLS[state.shell].short, title: "Default shell: " + SHELLS[state.shell].label }),
      cycleShell,
      soundEnabled: () => state.soundEnabled !== false,
      toggleSound: () => {
        state.soundEnabled = state.soundEnabled === false;
        save();
        if (state.soundEnabled) playSystemSound("notify");
      },
      click: () => playSystemSound("click"),
      relayout: () => {
        renderIcons();
        wins.forEach(fitWindow);
      },
      startedAt: BOOT,
      release: COTO_RELEASE
    });
    applyChrome();
    clock();
    renderIcons();
    void openingIntro();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && saveTimer !== null) {
        flushSave();
      }
    });
  }
  void boot().catch((error) => {
    console.error("MiniOS could not start", error);
    document.body.innerHTML = `<main class="boot-error"><h1>MiniOS could not start</h1><p>${esc(error instanceof Error ? error.message : error)}</p></main>`;
  });
})();
