/**
 * Weitere Bereiche der Redaktion: Geschichte, Feuerwehrhaus,
 * Veranstaltungen, Einstellungen (Kontakt, Social Media) und Konten.
 *
 * Laeuft nach admin.js und nutzt dessen Hilfen (request, el, $, toast,
 * failed, uploadButton, toRelative, state). Geschichte, Feuerwehrhaus und
 * Veranstaltungen teilen sich einen Editor, der aus einer Feldbeschreibung
 * erzeugt wird - neue Felder brauchen nur eine Zeile in COLLECTIONS.
 */
(() => {
  /* --------------------------------------------------------- Feldtypen */

  const field = (label, node, hint) =>
    el("label", { className: "field" }, [
      el("span", {}, [label]),
      node,
      ...(hint ? [el("small", { className: "hint", textContent: hint })] : []),
    ]);

  /** Bildvorschau; leere Adresse = Hinweis statt Bild. */
  const preview = (url) => {
    const box = el("div", { className: "img-preview" });
    const set = (value) => {
      box.textContent = "";
      box.append(value
        ? el("img", { src: value, alt: "", loading: "lazy" })
        : el("span", { className: "muted", textContent: "Noch kein Bild" }));
    };
    set(url);
    return { box, set };
  };

  /** Ein Bild: Vorschau, Hochladen/Austauschen, Entfernen. */
  const imageInput = (value, folder) => {
    const state = { url: value || "" };
    const view = preview(state.url);
    const remove = el("button", { className: "btn tiny ghost danger", type: "button", textContent: "Entfernen" });
    remove.addEventListener("click", () => { state.url = ""; view.set(""); });
    const node = el("div", { className: "image-input" }, [
      view.box,
      el("div", { className: "image-actions" }, [
        uploadButton(value ? "Bild austauschen" : "Bild hochladen", {
          folder,
          onDone: async ([created]) => { state.url = toRelative(created.source_url); view.set(created.source_url); },
        }),
        remove,
      ]),
    ]);
    return { node, get: () => state.url };
  };

  /** Mehrere Bilder mit Bildunterschrift, sortierbar. */
  const imagesInput = (value, folder) => {
    let items = (value || []).map((img) => ({ url: img.url, caption: img.caption || "", preview: img.image?.src || img.url }));
    const list = el("div", { className: "image-list" });
    const render = () => {
      list.textContent = "";
      items.forEach((item, index) => {
        const caption = el("input", { type: "text", value: item.caption, placeholder: "Bildunterschrift" });
        caption.addEventListener("input", () => { item.caption = caption.value; });
        const up = el("button", { className: "btn tiny ghost", type: "button", textContent: "↑", title: "Nach vorne", disabled: index === 0 });
        const down = el("button", { className: "btn tiny ghost", type: "button", textContent: "↓", title: "Nach hinten", disabled: index === items.length - 1 });
        const remove = el("button", { className: "btn tiny ghost danger", type: "button", textContent: "Entfernen" });
        up.addEventListener("click", () => { [items[index - 1], items[index]] = [items[index], items[index - 1]]; render(); });
        down.addEventListener("click", () => { [items[index + 1], items[index]] = [items[index], items[index + 1]]; render(); });
        remove.addEventListener("click", () => { items.splice(index, 1); render(); });
        list.append(el("div", { className: "image-row" }, [
          preview(item.preview).box,
          el("div", { className: "image-row-body" }, [caption, el("div", { className: "image-actions" }, [up, down, remove])]),
        ]));
      });
      if (!items.length) list.append(el("p", { className: "muted", textContent: "Noch keine Bilder." }));
    };
    render();
    const node = el("div", { className: "field-stack" }, [
      list,
      uploadButton("Bilder hochladen", {
        folder,
        multiple: true,
        onDone: async (created) => {
          items = items.concat(created.map((c) => ({ url: toRelative(c.source_url), caption: "", preview: c.source_url })));
          render();
        },
      }),
    ]);
    return { node, get: () => items.map(({ url, caption }) => ({ url, caption: caption.trim() })) };
  };

  /** Eingabe zu einer Feldbeschreibung; liefert { node, get }. */
  const input = (spec, value) => {
    switch (spec.type) {
      case "textarea": {
        const node = el("textarea", { rows: spec.rows || 4, value: value ?? "" });
        return { node, get: () => node.value.trim() };
      }
      case "checkbox": {
        const box = el("input", { type: "checkbox", checked: Boolean(value) });
        const node = el("span", { className: "check-inline" }, [box, el("span", { textContent: spec.checkLabel || "" })]);
        return { node, get: () => box.checked };
      }
      case "date":
      case "datetime-local": {
        const node = el("input", { type: spec.type, value: value ? String(value).slice(0, spec.type === "date" ? 10 : 16) : "" });
        return { node, get: () => node.value };
      }
      case "image":
        return imageInput(value, spec.folder);
      case "images":
        return imagesInput(value, spec.folder);
      default: {
        const node = el("input", { type: "text", value: value ?? "", placeholder: spec.placeholder || "" });
        return { node, get: () => node.value.trim() };
      }
    }
  };

  /* ---------------------------------------------------- Sammlungen */

  const COLLECTIONS = {
    history: {
      endpoint: "/history",
      container: "history-list",
      // Reihenfolge per Ziehen am Griff (Maus, Finger) oder Pfeiltasten.
      draggable: true,
      noun: "Ereignis",
      summary: (item) => [item.year || "ohne Jahr", item.title],
      fields: [
        { key: "year", label: "Jahr", hint: "z. B. 1889, „um 1900“ oder „Heute“", placeholder: "1889" },
        { key: "title", label: "Überschrift", required: true },
        { key: "body", label: "Beschreibung", type: "textarea", rows: 5 },
        { key: "image_url", label: "Bild", type: "image", folder: "Geschichte" },
        { key: "image_caption", label: "Bildunterschrift" },
        { key: "image_full", label: "Bildausschnitt", type: "checkbox", checkLabel: "Bild vollständig zeigen (nicht zuschneiden)" },
        { key: "source", label: "Quelle (intern)", type: "textarea", rows: 3, hint: "Nur für die Redaktion sichtbar, z. B. Chronik-Seite" },
        { key: "placeholder", label: "Platzhalter", type: "checkbox", checkLabel: "Angaben noch ungeprüft - auf der Website als Platzhalter kennzeichnen" },
        { key: "active", label: "Sichtbar", type: "checkbox", checkLabel: "Auf der Website anzeigen" },
      ],
      create: [{ key: "year", placeholder: "Jahr" }, { key: "title", placeholder: "Überschrift", required: true }],
    },
    house: {
      endpoint: "/house",
      container: "house-list",
      noun: "Bereich",
      summary: (item) => [`${item.images.length} Bild${item.images.length === 1 ? "" : "er"}`, item.title],
      fields: [
        { key: "title", label: "Überschrift", required: true },
        { key: "body", label: "Beschreibung", type: "textarea", rows: 5 },
        { key: "images", label: "Bilder", type: "images", folder: "Feuerwehrhaus", hint: "Das erste Bild ist das große; Reihenfolge mit ↑ ↓" },
        { key: "placeholder", label: "Platzhalter", type: "checkbox", checkLabel: "Text oder Bilder sind noch Platzhalter" },
        { key: "active", label: "Sichtbar", type: "checkbox", checkLabel: "Auf der Website anzeigen" },
      ],
      create: [{ key: "title", placeholder: "Name des Bereichs, z. B. Werkstatt", required: true }],
    },
    events: {
      endpoint: "/events",
      container: "events-list",
      noun: "Veranstaltung",
      manualOrder: false,
      summary: (item) => [formatWhen(item), item.title],
      fields: [
        { key: "title", label: "Name der Veranstaltung", required: true },
        { key: "starts_at", label: "Beginn", type: "datetime-local", required: true },
        { key: "ends_at", label: "Ende", type: "datetime-local", hint: "Leer: zwei Stunden nach Beginn" },
        { key: "all_day", label: "Ganztägig", type: "checkbox", checkLabel: "Ohne Uhrzeit" },
        { key: "location", label: "Ort" },
        { key: "description", label: "Beschreibung", type: "textarea", rows: 4 },
        { key: "flyer_url", label: "Flyer", type: "image", folder: "Veranstaltungen" },
        { key: "promote_from", label: "Bewerben ab", type: "date", hint: "Leer: ab sofort" },
        { key: "promote_until", label: "Bewerben bis", type: "date", hint: "Leer: bis zum Ende der Veranstaltung" },
        { key: "active", label: "Aktiv", type: "checkbox", checkLabel: "Popup auf der Website zeigen" },
      ],
      create: [
        { key: "title", placeholder: "Name der Veranstaltung", required: true },
        { key: "starts_at", type: "datetime-local", required: true },
      ],
    },
  };

  const formatWhen = (item) => {
    if (!item.starts_at) return "";
    const date = new Date(item.starts_at.length === 10 ? `${item.starts_at}T00:00` : item.starts_at);
    return date.toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  /** Datum bei ganztaegigen Veranstaltungen ohne Uhrzeit speichern. */
  const normalize = (name, data) => {
    if (name !== "events") return data;
    if (data.all_day) {
      data.starts_at = (data.starts_at || "").slice(0, 10);
      data.ends_at = (data.ends_at || "").slice(0, 10);
    }
    return data;
  };

  const store = {};

  /* ------------------------------------------------ Ziehen & Ablegen */

  const SVG = "http://www.w3.org/2000/svg";

  /** Griff zum Ziehen: sechs Punkte als SVG (kein Schriftzeichen). */
  const dragHandle = (item) => {
    const button = el("button", {
      type: "button",
      className: "drag-handle",
      title: "Ziehen zum Verschieben (oder Pfeiltasten)",
    });
    button.setAttribute("aria-label", `„${item.title}“ verschieben - Pfeiltaste hoch oder runter`);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 12 20");
    svg.setAttribute("aria-hidden", "true");
    for (const [cx, cy] of [[3, 4], [9, 4], [3, 10], [9, 10], [3, 16], [9, 16]]) {
      const dot = document.createElementNS(SVG, "circle");
      dot.setAttribute("cx", cx);
      dot.setAttribute("cy", cy);
      dot.setAttribute("r", "1.7");
      svg.append(dot);
    }
    button.append(svg);
    return button;
  };

  /**
   * Neue Reihenfolge speichern. Steht die Geschichte auf "automatisch nach
   * Jahreszahl", wird sie dabei auf "manuell" umgestellt - sonst hätte das
   * Verschieben auf der Website keine Wirkung.
   */
  const saveOrder = async (name, ids) => {
    const spec = COLLECTIONS[name];
    // Sofort anzeigen, dann speichern.
    const byId = new Map((store[name] || []).map((item) => [item.id, item]));
    store[name] = ids.map((id) => byId.get(id)).filter(Boolean);
    render(name);
    try {
      if (name === "history" && (state.settings["history.order"] || "year") === "year") {
        state.settings = await request("/settings", { method: "PATCH", json: { "history.order": "manual" } });
        const select = $("history-order");
        if (select) select.value = "manual";
        toast("Reihenfolge gespeichert und auf „Manuell“ umgestellt.");
      } else {
        toast("Reihenfolge gespeichert.");
      }
      await request(`${spec.endpoint}/order`, { method: "PUT", json: { ids } });
    } catch (error) {
      failed(error);
    }
    await reload(name);
  };

  /**
   * Ziehen per Pointer Events: funktioniert mit Maus, Finger und Stift.
   * Die gezogene Zeile folgt dem Zeiger, die anderen weichen aus; beim
   * Loslassen wird die neue Reihenfolge gespeichert. Am oberen und unteren
   * Fensterrand scrollt die Seite mit.
   */
  const enableDrag = (name, list) => {
    const cards = () => [...list.querySelectorAll(".collection-card")];
    const idsOf = (nodes) => nodes.map((node) => Number(node.dataset.id));

    for (const handle of list.querySelectorAll(".drag-handle")) {
      const card = handle.closest(".collection-card");

      // Der Griff sitzt in <summary>: ein Klick darauf soll nicht aufklappen.
      handle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });

      // Tastatur: Pfeiltasten verschieben um eine Position.
      handle.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const all = cards();
        const from = all.indexOf(card);
        const to = from + (event.key === "ArrowUp" ? -1 : 1);
        if (to < 0 || to >= all.length) return;
        const ids = idsOf(all);
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        saveOrder(name, ids).then(() => {
          list.querySelector(`.collection-card[data-id="${moved}"] .drag-handle`)?.focus();
        });
      });

      handle.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const all = cards();
        const from = all.indexOf(card);
        // Positionen in Seitenkoordinaten, damit Mitscrollen nichts verfälscht.
        const tops = all.map((node) => node.getBoundingClientRect().top + window.scrollY);
        const heights = all.map((node) => node.getBoundingClientRect().height);
        const startY = event.clientY + window.scrollY;
        let pointerY = event.clientY;
        let to = from;
        let frame = null;

        handle.setPointerCapture(event.pointerId);
        list.classList.add("is-sorting");
        card.classList.add("is-dragging");

        const update = () => {
          const dy = pointerY + window.scrollY - startY;
          card.style.transform = `translateY(${dy}px)`;
          const center = tops[from] + heights[from] / 2 + dy;
          to = all.filter((node, i) => i !== from && tops[i] + heights[i] / 2 < center).length;
          all.forEach((node, i) => {
            if (node === card) return;
            let shift = 0;
            if (from < to && i > from && i <= to) shift = -heights[from];
            if (from > to && i >= to && i < from) shift = heights[from];
            node.style.transform = shift ? `translateY(${shift}px)` : "";
          });
        };

        // Am Fensterrand mitscrollen, solange gezogen wird.
        const autoScroll = () => {
          const edge = 70;
          const speed = pointerY < edge ? -(edge - pointerY) / 4 : pointerY > window.innerHeight - edge ? (pointerY - (window.innerHeight - edge)) / 4 : 0;
          if (speed) {
            window.scrollBy(0, speed);
            update();
          }
          frame = requestAnimationFrame(autoScroll);
        };
        frame = requestAnimationFrame(autoScroll);

        const move = (e) => {
          pointerY = e.clientY;
          update();
        };
        const end = () => {
          cancelAnimationFrame(frame);
          handle.removeEventListener("pointermove", move);
          handle.removeEventListener("pointerup", end);
          handle.removeEventListener("pointercancel", end);
          list.classList.remove("is-sorting");
          card.classList.remove("is-dragging");
          for (const node of all) node.style.transform = "";
          if (to === from) return;
          const ids = idsOf(all);
          const [moved] = ids.splice(from, 1);
          ids.splice(to, 0, moved);
          saveOrder(name, ids);
        };

        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", end);
        handle.addEventListener("pointercancel", end);
      });
    }
  };

  const reload = async (name) => {
    const spec = COLLECTIONS[name];
    const path = name === "events" ? spec.endpoint : `${spec.endpoint}?include_inactive=1`;
    store[name] = await request(path);
    render(name);
  };

  const card = (name, item, index, items) => {
    const spec = COLLECTIONS[name];
    const inputs = spec.fields.map((f) => [f, input(f, item[f.key])]);

    const save = el("button", { className: "btn primary", type: "button", textContent: "Speichern" });
    const remove = el("button", { className: "btn ghost danger", type: "button", textContent: "Löschen" });
    save.addEventListener("click", async () => {
      const data = {};
      for (const [f, control] of inputs) data[f.key] = control.get();
      const missing = spec.fields.find((f) => f.required && !data[f.key]);
      if (missing) { toast(`${missing.label} fehlt.`, "err"); return; }
      save.disabled = true;
      try {
        await request(`${spec.endpoint}/${item.id}`, { method: "PATCH", json: normalize(name, data) });
        await reload(name);
        toast(`${spec.noun} gespeichert.`);
      } catch (error) {
        failed(error);
      } finally {
        save.disabled = false;
      }
    });
    remove.addEventListener("click", async () => {
      if (!confirm(`„${item.title}“ endgültig löschen?`)) return;
      try {
        await request(`${spec.endpoint}/${item.id}`, { method: "DELETE" });
        await reload(name);
        toast(`${spec.noun} gelöscht.`);
      } catch (error) {
        failed(error);
      }
    });

    const actions = [save, remove];
    // Bei automatischer Sortierung (Geschichte nach Jahr) kein Verschieben.
    const automatic = name === "history" && (state.settings["history.order"] || "year") === "year";
    if (spec.manualOrder !== false && !automatic) {
      const move = (step) => async () => {
        const ids = items.map((i) => i.id);
        const target = index + step;
        if (target < 0 || target >= ids.length) return;
        [ids[index], ids[target]] = [ids[target], ids[index]];
        try {
          await request(`${spec.endpoint}/order`, { method: "PUT", json: { ids } });
          await reload(name);
        } catch (error) {
          failed(error);
        }
      };
      const up = el("button", { className: "btn ghost", type: "button", textContent: "↑ Nach oben", disabled: index === 0 });
      const down = el("button", { className: "btn ghost", type: "button", textContent: "↓ Nach unten", disabled: index === items.length - 1 });
      up.addEventListener("click", move(-1));
      down.addEventListener("click", move(1));
      actions.unshift(up, down);
    }

    const [meta, title] = spec.summary(item);
    const badges = [
      ...(item.active === false ? [el("span", { className: "badge", textContent: "ausgeblendet" })] : []),
      ...(item.placeholder ? [el("span", { className: "badge warn", textContent: "Platzhalter" })] : []),
    ];
    const details = el("details", { className: "vehicle collection-card" }, [
      el("summary", {}, [
        ...(spec.draggable ? [dragHandle(item)] : []),
        el("span", { className: "slug", textContent: meta }),
        el("strong", { textContent: ` ${title}` }),
        ...badges,
      ]),
      el("div", { className: "vehicle-body" }, [
        ...inputs.map(([f, control]) => field(f.label, control.node, f.hint)),
        el("div", { className: "vehicle-actions" }, actions),
      ]),
    ]);
    details.dataset.id = String(item.id);
    return details;
  };

  const render = (name) => {
    const spec = COLLECTIONS[name];
    const list = $(spec.container);
    if (!list) return;
    list.textContent = "";
    const items = store[name] || [];

    // Neu anlegen
    const controls = spec.create.map((f) => [f, input({ type: f.type, placeholder: f.placeholder }, "")]);
    const add = el("button", { className: "btn primary", type: "button", textContent: `${spec.noun} anlegen` });
    add.addEventListener("click", async () => {
      const data = {};
      for (const [f, control] of controls) data[f.key] = control.get();
      const missing = spec.create.find((f) => f.required && !data[f.key]);
      if (missing) { controls.find(([f]) => f === missing)[1].node.focus(); return; }
      add.disabled = true;
      try {
        await request(spec.endpoint, { method: "POST", json: data });
        await reload(name);
        toast(`${spec.noun} angelegt - jetzt aufklappen und ausfüllen.`);
      } catch (error) {
        failed(error);
      } finally {
        add.disabled = false;
      }
    });
    list.append(el("div", { className: "create-row" }, [...controls.map(([, c]) => c.node), add]));

    if (!items.length) list.append(el("p", { className: "empty", textContent: "Noch keine Einträge." }));
    items.forEach((item, index) => list.append(card(name, item, index, items)));
    if (spec.draggable) enableDrag(name, list);
  };

  /* ------------------------------------------------- Einstellungen */

  const SETTINGS_GROUPS = [
    {
      container: "contact-form",
      fields: [
        { key: "contact.commanderName", label: "Name", hint: "z. B. HBI Max Muster" },
        { key: "contact.commanderRole", label: "Funktion", hint: "z. B. Feuerwehrkommandant" },
        { key: "contact.commanderPhone", label: "Telefon", hint: "z. B. +43 664 1234567" },
        { key: "contact.commanderEmail", label: "E-Mail", hint: "Leer lassen, wenn nur telefonisch" },
      ],
    },
    {
      container: "deputy-form",
      fields: [
        { key: "contact.deputyName", label: "Name", hint: "z. B. OBI Max Muster" },
        { key: "contact.deputyRole", label: "Funktion", hint: "wie auf der Kontaktseite angezeigt" },
        { key: "contact.deputyPhone", label: "Telefon", hint: "z. B. +43 664 1234567 - leer: kein Anruf-Knopf" },
        { key: "contact.deputyEmail", label: "E-Mail", hint: "optional" },
      ],
    },
    {
      container: "extra-form",
      fields: [
        { key: "contact.extraName", label: "Name", hint: "z. B. LM d.V. Max Muster" },
        { key: "contact.extraRole", label: "Funktion", hint: "wie auf der Kontaktseite angezeigt" },
        { key: "contact.extraPhone", label: "Telefon", hint: "z. B. +43 664 1234567 - leer: kein Anruf-Knopf" },
        { key: "contact.extraEmail", label: "E-Mail", hint: "optional" },
      ],
    },
    {
      container: "general-contact-form",
      fields: [
        { key: "contact.email", label: "E-Mail der Feuerwehr", hint: "z. B. ff.example@bfvgu.at" },
      ],
    },
    {
      container: "social-form",
      fields: [
        { key: "social.instagram", label: "Instagram", hint: "https://www.instagram.com/… - leer: kein Link" },
        { key: "social.facebook", label: "Facebook", hint: "https://www.facebook.com/… - leer: kein Link" },
      ],
    },
  ];

  const renderSettingsGroups = () => {
    for (const group of SETTINGS_GROUPS) {
      const form = $(group.container);
      if (!form) continue;
      form.textContent = "";
      const inputs = group.fields.map((f) => [f, el("input", { type: "text", value: state.settings[f.key] ?? "" })]);
      const save = el("button", { className: "btn primary", type: "button", textContent: "Speichern" });
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          const patch = Object.fromEntries(inputs.map(([f, node]) => [f.key, node.value.trim()]));
          state.settings = await request("/settings", { method: "PATCH", json: patch });
          renderSettingsGroups();
          toast("Gespeichert.");
        } catch (error) {
          failed(error);
        } finally {
          save.disabled = false;
        }
      });
      form.append(el("div", { className: "form-stack" }, [
        ...inputs.map(([f, node]) => field(f.label, node, f.hint)),
        el("div", {}, [save]),
      ]));
    }

    const order = $("history-order");
    if (order) {
      order.value = state.settings["history.order"] || "year";
      order.onchange = async () => {
        try {
          state.settings = await request("/settings", { method: "PATCH", json: { "history.order": order.value } });
          await reload("history");
          toast("Reihenfolge umgestellt.");
        } catch (error) {
          failed(error);
        }
      };
    }
  };

  /* ---------------------------------------------------------- Konten */

  const ROLE_LABEL = { editor: "Redaktion", admin: "Admin", master: "Master-Administrator" };
  let users = [];

  const renderUsers = () => {
    const list = $("users-list");
    if (!list) return;
    list.textContent = "";
    const mayManageAdmins = (state.permissions || []).includes("users:manage-admins");
    const roles = mayManageAdmins ? ["editor", "admin", "master"] : ["editor"];

    const username = el("input", { type: "text", placeholder: "Benutzername", autocomplete: "off" });
    const password = el("input", { type: "password", placeholder: "Startpasswort (mind. 12 Zeichen)", autocomplete: "new-password" });
    const role = el("select", {}, roles.map((r) => el("option", { value: r, textContent: ROLE_LABEL[r] })));
    const add = el("button", { className: "btn primary", type: "button", textContent: "Konto anlegen" });
    add.addEventListener("click", async () => {
      add.disabled = true;
      try {
        await request("/users", { method: "POST", json: { username: username.value.trim(), password: password.value, role: role.value } });
        users = await request("/users");
        renderUsers();
        toast("Konto angelegt. Das Startpasswort bitte persönlich weitergeben.");
      } catch (error) {
        failed(error);
      } finally {
        add.disabled = false;
      }
    });
    list.append(el("div", { className: "create-row" }, [username, password, role, add]));

    for (const user of users) {
      const editable = mayManageAdmins || user.role === "editor";
      const self = user.id === state.user?.id;
      const roleSelect = el("select", { disabled: !editable || self }, (editable ? roles : [user.role]).map((r) =>
        el("option", { value: r, textContent: ROLE_LABEL[r], selected: r === user.role })));
      const active = el("input", { type: "checkbox", checked: user.active, disabled: !editable || self });
      const reset = el("button", { className: "btn tiny ghost", type: "button", textContent: "Passwort setzen", disabled: !editable });
      const hasApp = Boolean(user.second_factor?.totp);
      const resetApp = el("button", { className: "btn tiny ghost", type: "button", textContent: "App zurücksetzen", disabled: !editable || !hasApp });
      const remove = el("button", { className: "btn tiny ghost danger", type: "button", textContent: "Löschen", disabled: !editable || self });

      const patch = async (json, message) => {
        try {
          await request(`/users/${user.id}`, { method: "PATCH", json });
          users = await request("/users");
          renderUsers();
          toast(message);
        } catch (error) {
          failed(error);
          renderUsers();
        }
      };
      roleSelect.addEventListener("change", () => patch({ role: roleSelect.value }, "Rolle geändert."));
      active.addEventListener("change", () => patch({ active: active.checked }, active.checked ? "Konto aktiviert." : "Konto gesperrt."));
      reset.addEventListener("click", () => {
        const next = prompt(`Neues Passwort für „${user.username}“ (mind. 12 Zeichen):`);
        if (next) patch({ password: next }, "Passwort gesetzt, alle Sitzungen des Kontos beendet.");
      });
      resetApp.addEventListener("click", async () => {
        if (!confirm(`Authenticator-App von „${user.username}“ zurücksetzen? Alle Sitzungen des Kontos werden beendet; beim nächsten Login wird die App mit dem Sicherheitspasswort neu eingerichtet.`)) return;
        try {
          await request(`/users/${user.id}/second-factor/reset`, { method: "POST" });
          users = await request("/users");
          renderUsers();
          toast("App zurückgesetzt.");
        } catch (error) {
          failed(error);
        }
      });
      remove.addEventListener("click", async () => {
        if (!confirm(`Konto „${user.username}“ löschen?`)) return;
        try {
          await request(`/users/${user.id}`, { method: "DELETE" });
          users = await request("/users");
          renderUsers();
          toast("Konto gelöscht.");
        } catch (error) {
          failed(error);
        }
      });

      list.append(el("div", { className: "user-row" }, [
        el("div", { className: "user-name" }, [
          el("strong", { textContent: user.username }),
          el("span", { className: "slug", textContent: user.last_login_at ? ` zuletzt ${new Date(user.last_login_at).toLocaleString("de-AT")}` : " noch nie angemeldet" }),
          el("span", { className: "slug", textContent: hasApp ? ` · App eingerichtet (${user.second_factor.backup_codes_left} Backup-Codes)` : " · App noch nicht eingerichtet" }),
        ]),
        roleSelect,
        el("label", { className: "check-inline" }, [active, el("span", { textContent: "aktiv" })]),
        el("div", { className: "image-actions" }, [reset, resetApp, remove]),
      ]));
    }
  };

  /** Eigenes Passwort aendern (fuer alle Rollen). */
  const renderOwnPassword = () => {
    const form = $("own-password");
    if (!form) return;
    form.textContent = "";
    const current = el("input", { type: "password", autocomplete: "current-password" });
    const next = el("input", { type: "password", autocomplete: "new-password" });
    const repeat = el("input", { type: "password", autocomplete: "new-password" });
    const save = el("button", { className: "btn primary", type: "button", textContent: "Passwort ändern" });
    save.addEventListener("click", async () => {
      if (next.value !== repeat.value) { toast("Die neuen Passwörter stimmen nicht überein.", "err"); return; }
      save.disabled = true;
      try {
        const result = await request("/auth/password", { method: "POST", json: { current: current.value, next: next.value } });
        state.csrf = result.csrf;
        current.value = next.value = repeat.value = "";
        toast("Passwort geändert. Andere Sitzungen wurden abgemeldet.");
      } catch (error) {
        failed(error);
      } finally {
        save.disabled = false;
      }
    });
    form.append(el("div", { className: "form-stack" }, [
      field("Bisheriges Passwort", current),
      field("Neues Passwort", next, "Mindestens 12 Zeichen"),
      field("Neues Passwort wiederholen", repeat),
      el("div", {}, [save]),
    ]));
  };

  /** Sicherheitsprotokoll (nur Master) - Lesen prueft der Server. */
  const LOG_LABEL = {
    login_success: "Anmeldung",
    login_backup_code: "Anmeldung mit Backup-Code",
    login_failed: "Falsches Passwort",
    login_blocked_locked: "Anmeldung bei gesperrtem Konto",
    account_locked: "Konto gesperrt (15 min)",
    second_factor_failed: "Falscher App-Code / Sicherheitspasswort",
    enroll_started: "App-Einrichtung begonnen",
    enroll_failed: "Falscher Code bei der App-Einrichtung",
    totp_enrolled: "App eingerichtet",
    backup_codes_renewed: "Neue Backup-Codes",
    backup_codes_renew_failed: "Falscher Code beim Erneuern der Backup-Codes",
    second_factor_reset: "App zurückgesetzt",
    password_change_failed: "Falsches bisheriges Passwort",
    shared_password_change_failed: "Falsches bisheriges Sicherheitspasswort",
    access_denied: "Zugriff verweigert",
    csrf_rejected: "Anfrage abgelehnt (CSRF)",
    rate_limited: "Zu viele Anfragen",
    admin_action: "Änderung",
    admin_action_failed: "Änderung abgelehnt",
    logout: "Abmeldung",
  };
  const WARN = new Set(["login_failed", "login_blocked_locked", "account_locked", "second_factor_failed", "enroll_failed",
    "backup_codes_renew_failed", "password_change_failed", "shared_password_change_failed", "access_denied", "csrf_rejected", "rate_limited", "login_backup_code"]);

  const renderSecurityLog = async () => {
    const box = $("security-log");
    if (!box || !(state.permissions || []).includes("security:manage")) return;
    box.textContent = "";
    let entries;
    try {
      entries = await request("/security/log?limit=200");
    } catch (error) {
      failed(error);
      return;
    }
    const onlyWarn = el("input", { type: "checkbox" });
    const list = el("div", { className: "log-list" });
    const draw = () => {
      list.textContent = "";
      const shown = entries.filter((e) => !onlyWarn.checked || WARN.has(e.event));
      if (!shown.length) list.append(el("p", { className: "muted", textContent: "Keine Einträge." }));
      for (const entry of shown) {
        list.append(el("div", { className: `log-row${WARN.has(entry.event) ? " warn" : ""}` }, [
          el("span", { className: "log-at", textContent: new Date(entry.at).toLocaleString("de-AT") }),
          el("strong", { textContent: LOG_LABEL[entry.event] ?? entry.event }),
          el("span", { textContent: entry.username || "–" }),
          el("span", { className: "slug", textContent: entry.ip || "" }),
          el("span", { className: "log-detail", textContent: entry.detail || "" }),
        ]));
      }
    };
    onlyWarn.addEventListener("change", draw);
    const reload = el("button", { className: "btn ghost", type: "button", textContent: "Aktualisieren" });
    reload.addEventListener("click", renderSecurityLog);
    box.append(el("div", { className: "pane-head" }, [
      el("label", { className: "check-inline" }, [onlyWarn, el("span", { textContent: "Nur Auffälliges" })]),
      reload,
    ]), list);
    draw();
  };

  /** Eigene Authenticator-App: Zustand und neue Backup-Codes. */
  const renderOwnSecondFactor = () => {
    const box = $("own-second-factor");
    if (!box) return;
    box.textContent = "";
    const status = state.secondFactor || {};
    const info = el("p", {
      className: "muted",
      textContent: status.totp
        ? `Eingerichtet. Noch ${status.backup_codes_left ?? 0} von 10 Backup-Codes unbenutzt.`
        : "Noch nicht eingerichtet.",
    });
    const code = el("input", { type: "text", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 8 });
    const renew = el("button", { className: "btn primary", type: "button", textContent: "Neue Backup-Codes erzeugen" });
    const output = el("ul", { className: "backup-codes" });
    renew.addEventListener("click", async () => {
      if (!confirm("Neue Backup-Codes erzeugen? Alle bisherigen werden ungültig.")) return;
      renew.disabled = true;
      try {
        const result = await request("/auth/backup-codes", { method: "POST", json: { code: code.value } });
        code.value = "";
        output.textContent = "";
        for (const item of result.backup_codes) output.append(el("li", { textContent: item }));
        state.secondFactor = { ...status, backup_codes_left: result.backup_codes.length };
        info.textContent = "Neue Backup-Codes - nur jetzt sichtbar. Bitte ausdrucken oder sicher speichern.";
        toast("Neue Backup-Codes erzeugt.");
      } catch (error) {
        failed(error);
      } finally {
        renew.disabled = false;
      }
    });
    box.append(el("div", { className: "form-stack" }, status.totp
      ? [info, field("Aktueller Code aus der App", code), el("div", {}, [renew]), output]
      : [info]));
  };

  /** Sicherheitspasswort (2FA) aendern - nur Master (serverseitig geprueft). */
  const renderSecondFactor = () => {
    const form = $("second-factor-form");
    if (!form) return;
    form.textContent = "";
    const current = el("input", { type: "password", autocomplete: "off" });
    const next = el("input", { type: "password", autocomplete: "new-password" });
    const repeat = el("input", { type: "password", autocomplete: "new-password" });
    const save = el("button", { className: "btn primary", type: "button", textContent: "Sicherheitspasswort ändern" });
    save.addEventListener("click", async () => {
      if (next.value !== repeat.value) { toast("Die neuen Eingaben stimmen nicht überein.", "err"); return; }
      save.disabled = true;
      try {
        await request("/security/second-factor", { method: "PUT", json: { current: current.value, next: next.value } });
        current.value = next.value = repeat.value = "";
        toast("Sicherheitspasswort geändert.");
      } catch (error) {
        failed(error);
      } finally {
        save.disabled = false;
      }
    });
    form.append(el("div", { className: "form-stack" }, [
      field("Bisheriges Sicherheitspasswort", current),
      field("Neues Sicherheitspasswort", next, "Mindestens 12 Zeichen"),
      field("Neues Sicherheitspasswort wiederholen", repeat),
      el("div", {}, [save]),
    ]));
  };

  /* --------------------------------------------------------- Einstieg */

  window.FFSections = {
    async loadAll() {
      const canUsers = (state.permissions || []).includes("users:manage");
      // Nur Bedienbarkeit - die Rechte prueft der Server bei jeder Anfrage.
      document.querySelectorAll("[data-requires]").forEach((node) => {
        node.hidden = !(state.permissions || []).includes(node.dataset.requires);
      });
      $("account-name").textContent = `${state.user?.username ?? ""} · ${ROLE_LABEL[state.user?.role] ?? ""}`;
      await Promise.all(Object.keys(COLLECTIONS).map(reload));
      if (canUsers) {
        users = await request("/users");
        renderUsers();
      }
      renderSettingsGroups();
      renderOwnPassword();
      renderOwnSecondFactor();
      renderSecondFactor();
      await renderSecurityLog();
    },
    renderSettingsGroups,
  };
})();
