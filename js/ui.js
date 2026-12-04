// ==========================================
// UI RENDERING MODULE
// Generates dynamic HTML components for cards, grids, modal, and team synergy
// ==========================================

import {
  getTypeMatchups,
  formatPokemonName,
  fixSpriteUrl,
  buildSpriteFallbacks,
  toShowdownSpriteSlug,
} from "./api.js";
import { getTeam, getTeamIds } from "./team.js";
import { isPokemonCaught, isPokemonFavorite } from "./storage.js";
import { escapeHtml, thumbImage } from "./utils.js";
import { svgIcon, typeIcon, typeBadge, evolutionItemImg, evolutionConditionIcons } from "./icons.js";

export const GAME_VERSIONS = [
  {
    value: "scarlet-violet",
    label: "Scarlet / Violet (Gen 9)",
    moveGroups: ["scarlet-violet"],
    flavorVersions: ["scarlet", "violet"],
  },
  {
    value: "sword-shield",
    label: "Sword / Shield (Gen 8)",
    moveGroups: ["sword-shield", "brilliant-diamond-and-shining-pearl", "legends-arceus"],
    flavorVersions: ["sword", "shield", "legends-arceus"],
  },
  {
    value: "sun-moon",
    label: "Sun / Moon (Gen 7)",
    moveGroups: ["sun-moon", "ultra-sun-ultra-moon", "lets-go-pikachu-lets-go-eevee"],
    flavorVersions: ["sun", "moon", "ultra-sun", "ultra-moon", "lets-go-pikachu", "lets-go-eevee"],
  },
  {
    value: "x-y",
    label: "X / Y (Gen 6)",
    moveGroups: ["x-y", "omega-ruby-alpha-sapphire"],
    flavorVersions: ["x", "y", "omega-ruby", "alpha-sapphire"],
  },
  {
    value: "black-white",
    label: "Black / White (Gen 5)",
    moveGroups: ["black-white", "black-2-white-2"],
    flavorVersions: ["black", "white", "black-2", "white-2"],
  },
  {
    value: "diamond-pearl",
    label: "Diamond / Pearl (Gen 4)",
    moveGroups: ["diamond-pearl", "platinum", "heartgold-soulsilver"],
    flavorVersions: ["diamond", "pearl", "platinum", "heartgold", "soulsilver"],
  },
  {
    value: "ruby-sapphire",
    label: "Ruby / Sapphire (Gen 3)",
    moveGroups: ["ruby-sapphire", "emerald", "firered-leafgreen", "colosseum", "xd"],
    flavorVersions: ["ruby", "sapphire", "emerald", "firered", "leafgreen"],
  },
  {
    value: "gold-silver",
    label: "Gold / Silver / Crystal (Gen 2)",
    moveGroups: ["gold-silver", "crystal"],
    flavorVersions: ["gold", "silver", "crystal"],
  },
  {
    value: "red-blue",
    label: "Red / Blue / Yellow (Gen 1)",
    moveGroups: ["red-blue", "yellow"],
    flavorVersions: ["red", "blue", "yellow"],
  },
];

export function getShortGameLabel(selectedVersion) {
  const matched = GAME_VERSIONS.find((g) => g.value === selectedVersion);
  const match = matched?.label.match(/\((Gen \d+)\)/i);
  return match ? match[1] : "Gen 9";
}

function getTeamSynergy(teamList) {
  const weaknessCounts = {};
  const resistanceCounts = {};

  teamList.forEach((pokemon) => {
    const { weaknesses, resistances } = getTypeMatchups(pokemon.types);
    weaknesses.forEach((w) => {
      weaknessCounts[w.type] = (weaknessCounts[w.type] || 0) + 1;
    });
    resistances.forEach((r) => {
      resistanceCounts[r.type] = (resistanceCounts[r.type] || 0) + 1;
    });
  });

  return { weaknessCounts, resistanceCounts };
}

export function createPokemonCard(pokemon, spriteMode = "artwork") {
  const formattedId = `#${String(pokemon.id).padStart(3, "0")}`;
  const primaryType = pokemon.types[0] || "normal";

  const typeBadges = pokemon.types
    .map((type) => typeBadge(type))
    .join("");

  // Determine correct image URL across the 3 modes ("artwork", "animated", "pixel")
  let displayImage = pokemon.officialArtwork || pokemon.image;
  if (spriteMode === "animated") {
    displayImage = pokemon.animatedImage || pokemon.officialArtwork || pokemon.image;
  } else if (spriteMode === "pixel") {
    displayImage = pokemon.sprite || `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${pokemon.id}.png`;
  }
  displayImage = fixSpriteUrl(displayImage);
  let cardFallbacks = buildSpriteFallbacks(pokemon, spriteMode, pokemon.rawName);
  if (spriteMode === "artwork") ({ src: displayImage, fallbacks: cardFallbacks } = thumbImage(displayImage, 180, cardFallbacks));

  const abilitiesText = (pokemon.abilities || [])
    .slice(0, 2)
    .map((a) => a.name)
    .join(", ") || "None";

  const isCaught = isPokemonCaught(pokemon.id);
  const isFav = isPokemonFavorite(pokemon.id);
  const isInTeam = getTeamIds().includes(Number(pokemon.id));

  return `
    <article class="pokemon-card type-glow-${primaryType}" data-id="${pokemon.id}" data-primary-type="${primaryType}">
      <div class="card-top-bar">
        <span class="card-id">${formattedId}</span>
        <div class="card-top-actions">
          <button class="icon-toggle-btn caught-btn ${isCaught ? 'active' : ''}" data-id="${pokemon.id}" title="${isCaught ? 'Identified / Caught' : 'Mark Caught'}" type="button">
            <i class="fa-solid fa-circle-check"></i>
          </button>
          <button class="icon-toggle-btn fav-btn ${isFav ? 'active' : ''}" data-id="${pokemon.id}" title="${isFav ? 'Favorited' : 'Favorite'}" type="button">
            <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
          </button>
        </div>
      </div>

      <div class="card-media">
        <img src="${displayImage}" data-fallbacks="${escapeHtml(cardFallbacks)}" alt="${escapeHtml(pokemon.name)}" class="card-image" loading="lazy" decoding="async" />
      </div>

      <h3 class="pokemon-name">${pokemon.name}</h3>
      <p class="pokemon-genus">${pokemon.genus}</p>
      
      <div class="card-types">
        ${typeBadges}
      </div>

      <div class="card-metrics-row">
        <span><i class="fa-solid fa-ruler-vertical"></i> ${pokemon.height}</span>
        <span><i class="fa-solid fa-weight-hanging"></i> ${pokemon.weight}</span>
      </div>

      <div class="card-ability-pill">
        <span class="pill-label">Ability:</span> ${abilitiesText}
      </div>

      <p class="pokemon-description"><span class="pokemon-description-text">"${pokemon.description}"</span></p>

      <div class="card-stats-preview">
        <div class="stat-mini">
          <span>HP</span>
          <div class="mini-bar-track"><div class="mini-bar-fill hp" style="width: ${Math.min(100, (pokemon.stats.hp / 255) * 100)}%"></div></div>
          <strong>${pokemon.stats.hp}</strong>
        </div>
        <div class="stat-mini">
          <span>ATK</span>
          <div class="mini-bar-track"><div class="mini-bar-fill atk" style="width: ${Math.min(100, (pokemon.stats.attack / 255) * 100)}%"></div></div>
          <strong>${pokemon.stats.attack}</strong>
        </div>
        <div class="stat-mini">
          <span>DEF</span>
          <div class="mini-bar-track"><div class="mini-bar-fill def" style="width: ${Math.min(100, (pokemon.stats.defense / 255) * 100)}%"></div></div>
          <strong>${pokemon.stats.defense}</strong>
        </div>
      </div>

      <div class="card-actions">
        <button class="add-team-btn ${isInTeam ? 'in-team' : ''}" data-id="${pokemon.id}" type="button" aria-pressed="${isInTeam}">
          <i class="fa-solid ${isInTeam ? 'fa-check' : 'fa-plus'}" aria-hidden="true"></i>
          <span>${isInTeam ? 'In Team' : 'Add to Team'}</span>
        </button>
      </div>
    </article>
  `;
}

export function renderSkeletonGrid(containerElement, count = 8) {
  if (!containerElement) return;
  const skeletons = Array.from({ length: count }, () => `
    <div class="pokemon-card skeleton-card" aria-hidden="true">
      <div class="card-top-bar">
        <span class="skeleton-line skeleton-shimmer" style="width: 42px; height: 12px;"></span>
        <span class="skeleton-line skeleton-shimmer" style="width: 36px; height: 14px;"></span>
      </div>
      <div class="card-media">
        <div class="skeleton-circle skeleton-shimmer"></div>
      </div>
      <div class="skeleton-line skeleton-shimmer" style="width: 65%; height: 15px; margin: 6px auto 4px;"></div>
      <div class="skeleton-line skeleton-shimmer" style="width: 48%; height: 10px; margin: 0 auto 8px;"></div>
      <div style="display: flex; gap: 6px; justify-content: center; margin-bottom: 10px;">
        <span class="skeleton-pill skeleton-shimmer"></span>
        <span class="skeleton-pill skeleton-shimmer"></span>
      </div>
      <div class="skeleton-line skeleton-shimmer" style="width: 100%; height: 32px; border-radius: 6px; margin-bottom: 8px;"></div>
      <div class="skeleton-line skeleton-shimmer" style="width: 100%; height: 28px; border-radius: 8px; margin-top: auto;"></div>
    </div>
  `).join("");
  containerElement.innerHTML = skeletons;
}

export function renderPokemonGrid(pokemonList, containerElement, spriteMode = "artwork", append = false) {
  if (!append) {
    containerElement.innerHTML = "";
    // Invalidate any batch still being added card by card
    containerElement.dataset.renderGen = String(Number(containerElement.dataset.renderGen || 0) + 1);
  }

  if (!pokemonList || pokemonList.length === 0) {
    if (!append) {
      containerElement.innerHTML = `<p class="status-message">No Pokémon found.</p>`;
    }
    return;
  }

  if (append) {
    // Add scroll batches one card per frame in the background, so a new batch
    // never freezes scrolling with one big style/layout/decode pass.
    return appendCardsGradually(pokemonList, containerElement, spriteMode);
  } else {
    containerElement.innerHTML = pokemonList.map((pokemon) => createPokemonCard(pokemon, spriteMode)).join("");
  }
}

function appendCardsGradually(pokemonList, containerElement, spriteMode) {
  return new Promise((resolve) => {
    let i = 0;
    const gen = containerElement.dataset.renderGen;
    const addOne = () => {
      // Grid was reset (new search/filter) while we were still adding
      if (!containerElement.isConnected || containerElement.dataset.renderGen !== gen) return resolve();
      const scrollLoader = document.getElementById("scroll-loader");
      const sentinel = containerElement.querySelector("#grid-sentinel");
      const anchor = scrollLoader || sentinel;
      const html = createPokemonCard(pokemonList[i], spriteMode);
      if (anchor) anchor.insertAdjacentHTML("beforebegin", html);
      else containerElement.insertAdjacentHTML("beforeend", html);
      i++;
      if (i < pokemonList.length) requestAnimationFrame(addOne);
      else {
        scrollLoader?.remove();
        resolve();
      }
    };
    requestAnimationFrame(addOne);
  });
}

export function renderFavoritesGrid(pokemonList, containerElement) {
  if (!pokemonList || pokemonList.length === 0) {
    containerElement.innerHTML = `<div class="modal-empty-state">No favorite Pokémon recorded yet.</div>`;
    return;
  }

  containerElement.innerHTML = pokemonList
    .map((p) => {
      const typeBadges = (p.types || [])
        .map((t) => typeBadge(t))
        .join("");
      const { src: officialArt, fallbacks: favFallbacks } = thumbImage(
        fixSpriteUrl(p.officialArtwork || p.image), 200, buildSpriteFallbacks(p, "artwork", p.rawName));

      return `
        <div class="fav-compact-card" data-id="${p.id}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(p.name)}">
          <button type="button" class="fav-unfavorite-btn" data-id="${p.id}" title="Unfavorite" aria-label="Remove ${escapeHtml(p.name)} from favorites">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <img src="${officialArt}" data-fallbacks="${escapeHtml(favFallbacks)}" alt="${escapeHtml(p.name)}" class="fav-compact-img" loading="lazy" decoding="async" />
          <span class="fav-compact-id">#${String(p.id).padStart(3, "0")}</span>
          <h4 class="fav-compact-name">${p.name}</h4>
          <div class="fav-compact-types">${typeBadges}</div>
        </div>
      `;
    })
    .join("");
}

function getArtworkForEvoNode(evoNode) {
  if (evoNode.customImage) return fixSpriteUrl(evoNode.customImage);

  const idParts = (evoNode.speciesUrl || "").split("/").filter(Boolean);
  const numericId = idParts.length > 0 ? idParts[idParts.length - 1] : null;

  if (numericId && !isNaN(Number(numericId))) {
    return `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${numericId}.png`;
  }
  const slug = toShowdownSpriteSlug(evoNode.speciesName);
  return `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`;
}

function getEvoNodeFallbacks(evoNode) {
  const idParts = (evoNode.speciesUrl || "").split("/").filter(Boolean);
  const numericId = idParts.length > 0 && !isNaN(Number(idParts[idParts.length - 1])) ? idParts[idParts.length - 1] : null;
  const chain = buildSpriteFallbacks(numericId, "artwork", evoNode.speciesName);
  return evoNode.customImage ? `${fixSpriteUrl(evoNode.customImage)}|${chain}` : chain;
}

function renderBattleFormsRow(battleForms, currentRawName) {
  if (!battleForms || battleForms.length === 0) return "";

  const cardsHtml = battleForms
    .map((form) => {
      const isCurrent = form.name.toLowerCase() === currentRawName.toLowerCase();
      const primaryImg = getBattleFormImageSrc(form);
      const formFallbacks = getBattleFormFallbacks(form, primaryImg);

      return `
        <div class="battle-fork-item">
          <div class="battle-connector">
            <span class="battle-trigger-pill">${evolutionItemImg("", form.trigger)}<span>${form.trigger}</span></span>
            <span class="evo-arrow-char">${svgIcon("arrowRight", "evo-arrow-svg")}</span>
          </div>
          <div class="evo-node battle-form-card ${isCurrent ? "active" : ""}" data-species="${form.name}" title="${form.displayName}">
            <div class="battle-form-tag">Mega Form</div>
            <div class="evo-avatar-wrap">
              <img 
                src="${primaryImg}" 
                data-fallbacks="${escapeHtml(formFallbacks)}"
                alt="${escapeHtml(form.displayName)}" 
                class="evo-img" 
                loading="lazy"
                decoding="async"
              />
            </div>
            <span class="evo-name">${form.displayName}</span>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="battle-forms-fork-container">
      ${cardsHtml}
    </div>
  `;
}

function getBattleFormImageSrc(form) {
  if (form.image || form.customImage) {
    return fixSpriteUrl(form.image || form.customImage);
  }

  if (form.id && !isNaN(Number(form.id))) {
    return `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${form.id}.png`;
  }

  const slug = toShowdownSpriteSlug(form.name);
  return `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`;
}

function getBattleFormFallbacks(form, primaryImg) {
  const formSlug = toShowdownSpriteSlug(form.name);
  const baseName = form.baseSpecies || form.name.split("-")[0];
  const baseSlug = toShowdownSpriteSlug(baseName);
  const idFallbacks = form.id && !isNaN(Number(form.id)) ? buildSpriteFallbacks(form.id, "artwork", form.name) : "";
  const list = [
    primaryImg,
    ...idFallbacks.split("|").filter(Boolean),
    formSlug ? `https://play.pokemonshowdown.com/sprites/dex/${formSlug}.png` : "",
    formSlug ? `https://play.pokemonshowdown.com/sprites/ani/${formSlug}.gif` : "",
    baseSlug ? `https://play.pokemonshowdown.com/sprites/dex/${baseSlug}.png` : "",
  ].filter(Boolean);
  return [...new Set(list)].join("|");
}

export function buildEvolutionTreeHtml(evoNode, currentRawName, varieties = []) {
  if (!evoNode) return `<p class="empty-note">This Pokémon does not evolve.</p>`;

  if (evoNode.battleForms && Array.isArray(evoNode.battleForms)) {
    evoNode.battleForms.forEach((form) => {
      const match = (varieties || []).find(
        (v) => (v.rawName || v.name || "").toLowerCase() === (form.name || "").toLowerCase()
      );
      if (match && match.image) {
        form.image = match.image;
      }
    });
  }

  const isCurrent = evoNode.speciesName.toLowerCase() === currentRawName.toLowerCase();
  const artworkUrl = getArtworkForEvoNode(evoNode);
  const displayName = evoNode.displayName || formatPokemonName(evoNode.speciesName);
  const evoFallbacks = getEvoNodeFallbacks(evoNode);

  const nodeCard = `
    <div class="evo-node ${isCurrent ? "active" : ""}" data-species="${evoNode.speciesName}">
      <div class="evo-avatar-wrap">
        <img 
          src="${artworkUrl}" 
          data-fallbacks="${escapeHtml(evoFallbacks)}"
          alt="${escapeHtml(displayName)}" 
          class="evo-img" 
          loading="lazy" 
          decoding="async"
        />
      </div>
      <span class="evo-name">${displayName}</span>
    </div>
  `;

  const battleForms = evoNode.battleForms || [];
  let evolvesTo = [...(evoNode.evolvesTo || [])];

  if (evoNode.speciesName.toLowerCase() === "sandshrew" && evolvesTo.length === 1) {
    const origReq = evolvesTo[0].evolutionRequirement || "";
    if (origReq.includes("Ice Stone") || origReq.includes("/")) {
      evolvesTo = [
        {
          ...evolvesTo[0],
          displayName: "Sandslash",
          speciesName: "sandslash",
          evolutionRequirement: "Level 22"
        },
        {
          ...evolvesTo[0],
          displayName: "Alolan Sandslash",
          speciesName: "sandslash-alola",
          evolutionRequirement: "Use Ice Stone",
          customImage: "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/10102.png"
        }
      ];
    }
  }

  if (evolvesTo.length > 0 && battleForms.length > 0) {
    const megaBranchesHtml = battleForms.map((form) => {
      const isFormCurrent = form.name.toLowerCase() === currentRawName.toLowerCase();
      const primaryImg = getBattleFormImageSrc(form);
      const formFallbacks = getBattleFormFallbacks(form, primaryImg);

      return `
        <div class="evo-branch-col">
          <div class="evo-connector-badge">
            <span class="battle-trigger-pill">${evolutionItemImg("", form.trigger)}<span>${form.trigger}</span></span>
            <span class="evo-arrow-char">${svgIcon("arrowRight", "evo-arrow-svg")}</span>
          </div>
          <div class="evo-node battle-form-card ${isFormCurrent ? "active" : ""}" data-species="${form.name}">
            <div class="battle-form-tag">Mega Form</div>
            <div class="evo-avatar-wrap">
              <img src="${primaryImg}" data-fallbacks="${escapeHtml(formFallbacks)}" alt="${escapeHtml(form.displayName)}" class="evo-img" loading="lazy" decoding="async" />
            </div>
            <span class="evo-name">${form.displayName}</span>
          </div>
        </div>
      `;
    }).join("");

    const regularBranchesHtml = evolvesTo.map((child) => `
      <div class="evo-branch-col">
        <div class="evo-connector-badge">
          <span class="evo-trigger-pill">${evolutionItemImg(child.evolutionRequirement, child.evolutionItem)}${evolutionConditionIcons(child.evolutionRequirement)}<span>${child.evolutionRequirement || "Level up"}</span></span>
          <span class="evo-arrow-char">${svgIcon("arrowRight", "evo-arrow-svg")}</span>
        </div>
        ${buildEvolutionTreeHtml(child, currentRawName)}
      </div>
    `).join("");

    return `
      <div class="evo-stage-node">
        <div class="evo-node-cluster">
          ${nodeCard}
        </div>
        <div class="evo-stage-branches">
          ${megaBranchesHtml}
          ${regularBranchesHtml}
        </div>
      </div>
    `;
  }

  const battleFormsUnderNode = battleForms.length > 0 ? renderBattleFormsRow(battleForms, currentRawName) : "";

  const standardBranchesHtml = evolvesTo.map((child) => `
    <div class="evo-branch-col">
      <div class="evo-connector-badge">
        <span class="evo-trigger-pill">${evolutionItemImg(child.evolutionRequirement, child.evolutionItem)}${evolutionConditionIcons(child.evolutionRequirement)}<span>${child.evolutionRequirement || "Level up"}</span></span>
        <span class="evo-arrow-char">${svgIcon("arrowRight", "evo-arrow-svg")}</span>
      </div>
      ${buildEvolutionTreeHtml(child, currentRawName)}
    </div>
  `).join("");

  return `
    <div class="evo-stage-node">
      <div class="evo-node-cluster">
        ${nodeCard}
        ${battleFormsUnderNode}
      </div>
      ${standardBranchesHtml ? `<div class="evo-stage-branches${evolvesTo.length > 1 ? " evo-split" : ""}" data-count="${evolvesTo.length}">${standardBranchesHtml}</div>` : ""}
    </div>
  `;
}

export function getFilteredMoves(pokemon, selectedVersion, methodCategory) {
  if (!pokemon.moves || pokemon.moves.length === 0) return [];

  const matchedGameObj = GAME_VERSIONS.find((g) => g.value === selectedVersion);
  const targetGroups = matchedGameObj ? matchedGameObj.moveGroups : [selectedVersion];

  return pokemon.moves
    .map((m) => {
      let detail = m.versions.find((v) => targetGroups.includes(v.versionGroup));

      if (!detail && m.versions.length > 0) {
        detail = m.versions[m.versions.length - 1];
      }

      if (!detail) return null;

      let category = "level-up";
      if (detail.learnMethod === "machine") category = "machine";
      else if (detail.learnMethod === "egg") category = "egg";
      else if (detail.learnMethod === "tutor") category = "tutor";

      if (category !== methodCategory) return null;

      return {
        name: m.name,
        level: detail.levelLearned ?? null,
        method: detail.learnMethod || category,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const lvlA = typeof a.level === "number" ? a.level : 999;
      const lvlB = typeof b.level === "number" ? b.level : 999;
      return lvlA - lvlB;
    });
}

export function getPokemonFlavorText(pokemon, selectedVersion) {
  if (!pokemon.flavorTextEntries || pokemon.flavorTextEntries.length === 0) {
    return pokemon.description || "No Pokédex description available.";
  }

  const matchedGame = GAME_VERSIONS.find((g) => g.value === selectedVersion);
  if (matchedGame) {
    const found = pokemon.flavorTextEntries.find((entry) =>
      matchedGame.flavorVersions.includes(entry.version)
    );
    if (found) return found.flavorText;
  }

  return pokemon.flavorTextEntries[pokemon.flavorTextEntries.length - 1].flavorText;
}

export function renderMoveTableRows(moves, category) {
  if (!moves || moves.length === 0) {
    return `<tr><td colspan="3" class="empty-note">No moves found for this category in the selected generation.</td></tr>`;
  }

  const formatMethodLabel = (method) => {
    if (method === "level-up") return "Level Up";
    if (method === "machine") return "TM / HM";
    if (method === "egg") return "Egg Move";
    if (method === "tutor") return "Move Tutor";
    return formatPokemonName(method);
  };

  return moves
    .map((m) => {
      let levelText = "-";
      if (category === "level-up") {
        levelText = m.level === 0 ? "Evo" : (m.level ?? "-");
      }

      return `
        <tr class="move-row">
          <td class="move-level">${levelText}</td>
          <td class="move-name">${m.name}</td>
          <td class="move-type"><span class="badge-subtle badge-method-${m.method}">${formatMethodLabel(m.method)}</span></td>
        </tr>
      `;
    })
    .join("");
}

export function renderPokemonModal(pokemon, containerElement, selectedGame = "scarlet-violet", navContext = null) {
  const formattedId = `#${String(pokemon.id).padStart(3, "0")}`;
  const primaryType = pokemon.types[0] || "normal";
  const typeBadges = pokemon.types
    .map((type) => typeBadge(type))
    .join("");

  const currentFlavorText = getPokemonFlavorText(pokemon, selectedGame);

  const { weaknesses, resistances } = getTypeMatchups(pokemon.types);
  const formatMultiplier = (m) => (m === 4 ? "4×" : m === 2 ? "2×" : m === 0.5 ? "½×" : m === 0.25 ? "¼×" : m === 0 ? "0×" : `${m}×`);

  const weaknessBadgesHtml = weaknesses.length > 0
    ? weaknesses.map((w) => `
        <div class="matchup-pill weak">
          <span class="type-dot type-${w.type}">${typeIcon(w.type)}</span>
          <span class="pill-name">${w.type}</span>
          <span class="pill-multiplier">${formatMultiplier(w.multiplier)}</span>
        </div>
      `).join("")
    : `<span class="none-text">None</span>`;

  const resistanceBadgesHtml = resistances.length > 0
    ? resistances.map((r) => `
        <div class="matchup-pill resist">
          <span class="type-dot type-${r.type}">${typeIcon(r.type)}</span>
          <span class="pill-name">${r.type}</span>
          <span class="pill-multiplier">${formatMultiplier(r.multiplier)}</span>
        </div>
      `).join("")
    : `<span class="none-text">None</span>`;

  const abilitiesHtml = (pokemon.abilities || [])
    .map(
      (a) => `
      <div class="ability-card ${a.isHidden ? 'hidden-ability' : ''}">
        <div class="ability-title-row">
          <span class="ability-name">${a.name}</span>
          <span class="ability-badge">${a.isHidden ? 'Hidden' : 'Standard'}</span>
        </div>
      </div>
    `
    )
    .join("");

  const statRowsHtml = [
    { label: "HP", key: "hp", gradient: "linear-gradient(90deg, #ef4444, #f87171)", val: pokemon.stats.hp, bounds: pokemon.statBounds.hp },
    { label: "Attack", key: "atk", gradient: "linear-gradient(90deg, #f97316, #fb923c)", val: pokemon.stats.attack, bounds: pokemon.statBounds.attack },
    { label: "Defense", key: "def", gradient: "linear-gradient(90deg, #eab308, #facc15)", val: pokemon.stats.defense, bounds: pokemon.statBounds.defense },
    { label: "Sp. Atk", key: "spatk", gradient: "linear-gradient(90deg, #3b82f6, #60a5fa)", val: pokemon.stats.spAtk, bounds: pokemon.statBounds.spAtk },
    { label: "Sp. Def", key: "spdef", gradient: "linear-gradient(90deg, #10b981, #34d399)", val: pokemon.stats.spDef, bounds: pokemon.statBounds.spDef },
    { label: "Speed", key: "spd", gradient: "linear-gradient(90deg, #ec4899, #f472b6)", val: pokemon.stats.speed, bounds: pokemon.statBounds.speed },
  ]
    .map((s) => {
      const pct = Math.min(100, Math.round((s.val / 255) * 100));
      return `
      <div class="stat-calc-row">
        <span class="stat-name">${s.label}</span>
        <strong class="stat-val">${s.val}</strong>
        <div class="stat-meter-track">
          <div class="stat-meter-bar stat-${s.key}" style="width: ${pct}%; background: ${s.gradient};"></div>
        </div>
        <span class="stat-bound min">${s.bounds.min}</span>
        <span class="stat-bound max">${s.bounds.max}</span>
      </div>
    `;
    })
    .join("");

  const bst = Object.values(pokemon.stats).reduce((acc, c) => acc + c, 0);

  const varietiesHtml = (pokemon.varieties || [])
    .map((v) => {
      const { src: varImg, fallbacks: varFallbacks } = thumbImage(
        fixSpriteUrl(v.image), 200, buildSpriteFallbacks(v.id, "artwork", v.rawName));
      return `
      <div class="variety-card-item ${v.rawName === pokemon.rawName ? 'active' : ''}" data-name="${v.rawName}">
        <div class="variety-thumb-wrap">
          <img src="${varImg}" data-fallbacks="${escapeHtml(varFallbacks)}" alt="${escapeHtml(v.name)}" class="variety-thumb-img" loading="lazy" decoding="async" />
        </div>
        <span class="variety-card-label">${v.name}</span>
      </div>
    `;
    })
    .join("");

  const evolutionChainHtml = buildEvolutionTreeHtml(pokemon.evolutionTree, pokemon.rawName, pokemon.varieties);

  const levelUpMoves = getFilteredMoves(pokemon, selectedGame, "level-up");
  const machineMoves = getFilteredMoves(pokemon, selectedGame, "machine");
  const eggMoves = getFilteredMoves(pokemon, selectedGame, "egg");
  const tutorMoves = getFilteredMoves(pokemon, selectedGame, "tutor");
  const moveRowsHtml = renderMoveTableRows(levelUpMoves, "level-up");

  let genderRatioHtml = `<span class="gender-genderless">Genderless</span>`;
  if (pokemon.genderRate !== -1) {
    const femalePct = (pokemon.genderRate / 8) * 100;
    const malePct = 100 - femalePct;
    genderRatioHtml = `
      <div class="gender-ratio-bar">
        <span class="male-text">${svgIcon("male", "gender-svg-icon")} ${malePct}%</span>
        <div class="gender-track">
          <div class="gender-fill-male" style="width: ${malePct}%"></div>
          <div class="gender-fill-female" style="width: ${femalePct}%"></div>
        </div>
        <span class="female-text">${svgIcon("female", "gender-svg-icon")} ${femalePct}%</span>
      </div>
    `;
  }

  const versionButtonsHtml = GAME_VERSIONS.map(
    (g) => `
      <button 
        type="button" 
        class="game-pill-btn ${g.value === selectedGame ? 'active' : ''}" 
        data-game="${g.value}">
        ${g.label}
      </button>
    `
  ).join("");

  const isCaught = isPokemonCaught(pokemon.id);
  const isFav = isPokemonFavorite(pokemon.id);
  const isInTeam = getTeamIds().includes(Number(pokemon.id));

  const normalImg = fixSpriteUrl(pokemon.officialArtwork || pokemon.image);
  const shinyFallback = `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/shiny/${pokemon.id}.png`;
  const shinyImg = fixSpriteUrl(pokemon.shinyArtwork || shinyFallback);
  const normalFallbacks = buildSpriteFallbacks(pokemon, "artwork", pokemon.rawName);
  const shinyFallbacks = buildSpriteFallbacks(pokemon, "shiny", pokemon.rawName);

  const heldItemsText =
    pokemon.heldItems && pokemon.heldItems.length > 0
      ? pokemon.heldItems
          .map((h) => (h.rarity !== null && h.rarity !== undefined ? `${h.name} (${h.rarity}%)` : h.name))
          .join(", ")
      : "None";

  containerElement.innerHTML = `
    <div class="modal-nav-strip">
      <span class="modal-nav-counter">${formattedId}</span>
    </div>

    <div class="modal-top-layout modal-hero-banner type-glow-${primaryType}">
      <div class="modal-image-container modal-image-wrapper">
        <img 
          id="modal-primary-img" 
          src="${normalImg}" 
          data-normal="${normalImg}" 
          data-shiny="${shinyImg}" 
          data-normal-fallbacks="${escapeHtml(normalFallbacks)}"
          data-shiny-fallbacks="${escapeHtml(shinyFallbacks)}"
          data-fallbacks="${escapeHtml(normalFallbacks)}"
          alt="${escapeHtml(pokemon.name)}" 
          class="modal-image" draggable="false"
          decoding="async"
          fetchpriority="high"
        />
      </div>

      <div class="modal-header-info">
        <span class="modal-card-id">${formattedId}</span>
        <div class="modal-title-row">
          <h2 class="modal-title" id="pokemon-modal-title">${pokemon.name}</h2>
          ${pokemon.cry ? `<button class="modal-cry-btn" id="modal-play-cry" title="Play Cry" type="button"><i class="fa-solid fa-volume-high"></i></button>` : ""}
        </div>
        <p class="pokemon-genus">${pokemon.genus}</p>
        <div class="card-types">${typeBadges}</div>
        <div class="modal-hero-metrics">
          <span><i class="fa-solid fa-ruler-vertical" aria-hidden="true"></i> ${pokemon.height}</span>
          <span><i class="fa-solid fa-weight-hanging" aria-hidden="true"></i> ${pokemon.weight}</span>
          <span><i class="fa-solid fa-bolt" aria-hidden="true"></i> BST ${bst}</span>
        </div>
      </div>
    </div>

    <div class="modal-bottom-details">
      <section class="detail-section entry-section">
        <p class="pokemon-description" id="modal-flavor-text">"${currentFlavorText}"</p>
        <div id="modal-voice-indicator" class="pokedex-voice-bar" title="Play / Stop Pokédex Voice">
          <div class="voice-wave"><span></span><span></span><span></span><span></span></div>
          <span class="voice-label" id="modal-voice-status">Pokédex Voice</span>
        </div>
      </section>

      ${pokemon.varieties && pokemon.varieties.length > 1 ? `
        <section class="detail-section forms-section">
          <h4 class="section-title">Forms & Gimmicks</h4>
          <div class="varieties-artwork-grid" id="modal-variety-chips">
            ${varietiesHtml}
          </div>
        </section>
      ` : ""}

      <section class="detail-section abilities-section">
        <h4 class="section-title">Abilities</h4>
        <div class="abilities-list">
          ${abilitiesHtml}
        </div>
      </section>

      <section class="detail-section matchups-section">
        <h4 class="section-title">Defensive Type Matchups</h4>
        <div class="modal-matchups">
          <div class="matchup-group">
            <span class="sub-label">Weaknesses</span>
            <div class="matchup-badges">${weaknessBadgesHtml}</div>
          </div>
          <div class="matchup-group">
            <span class="sub-label">Resistances & Immunities</span>
            <div class="matchup-badges">${resistanceBadgesHtml}</div>
          </div>
        </div>
      </section>

      <section class="detail-section stats-section">
        <div class="section-title-row">
          <h4 class="section-title">Stats</h4>
          <span class="bst-tag">BST: <strong>${bst}</strong></span>
        </div>
        <div class="stat-calc-header">
          <span>Stat</span>
          <span>Base</span>
          <span class="meter-col"></span>
          <span class="bound-title">Min</span>
          <span class="bound-title">Max</span>
        </div>
        <div class="stats-calc-table">
          ${statRowsHtml}
        </div>
        <p class="stat-legend-note">Level 100 range. Min: 0 IVs, 0 EVs, hindering nature. Max: 31 IVs, 252 EVs, beneficial nature.</p>
      </section>

      <section class="detail-section evolution-section">
        <h4 class="section-title">Evolution Chain</h4>
        <div class="evolution-tree-container" id="modal-evo-tree">
          ${evolutionChainHtml}
        </div>
      </section>

      <div class="modal-two-columns">
        <section class="detail-section">
          <h4 class="section-title">Training</h4>
          <ul class="data-list">
            <li><span>EV Yield:</span> <strong>${pokemon.evYield}</strong></li>
            <li><span>Catch Rate:</span> <strong>${pokemon.catchRate}</strong></li>
            <li><span>Base Friendship:</span> <strong>${pokemon.baseFriendship}</strong></li>
            <li><span>Base Exp:</span> <strong>${pokemon.baseExp}</strong></li>
            <li><span>Growth Rate:</span> <strong>${pokemon.growthRate}</strong></li>
            <li>
              <span>Held Items:</span> 
              <strong>${heldItemsText}</strong>
            </li>
          </ul>
        </section>

        <section class="detail-section">
          <h4 class="section-title">Breeding</h4>
          <ul class="data-list">
            <li><span>Egg Groups:</span> <strong>${pokemon.eggGroups.join(", ")}</strong></li>
            <li><span>Hatch Steps:</span> <strong>${pokemon.hatchCounter}</strong></li>
            <li><span>Gender Ratio:</span> <div class="val-inline">${genderRatioHtml}</div></li>
          </ul>
        </section>
      </div>

      <section class="detail-section moves-section">
        <div class="movepool-header">
          <h4 class="section-title">Movepool</h4>
          <div class="movepool-tabs" id="movepool-category-tabs">
            <button class="tab-btn active" data-category="level-up" type="button">Level Up <span class="tab-count" data-tab-count="level-up">${levelUpMoves.length}</span></button>
            <button class="tab-btn" data-category="machine" type="button">TM / HM <span class="tab-count" data-tab-count="machine">${machineMoves.length}</span></button>
            <button class="tab-btn" data-category="egg" type="button">Egg <span class="tab-count" data-tab-count="egg">${eggMoves.length}</span></button>
            <button class="tab-btn" data-category="tutor" type="button">Tutor <span class="tab-count" data-tab-count="tutor">${tutorMoves.length}</span></button>
          </div>
        </div>

        <div class="table-scroll-wrap">
          <table class="moves-table">
            <thead>
              <tr>
                <th style="width: 20%;">Lvl</th>
                <th style="width: 55%;">Move</th>
                <th style="width: 25%;">Method</th>
              </tr>
            </thead>
            <tbody id="modal-moves-body">
              ${moveRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

    </div>

    <!-- Pinned Bottom Action Bar -->
    <div class="modal-bottom-action-bar">
      <button type="button" id="modal-prev-btn" class="modal-step-btn" ${navContext && !navContext.hasPrev ? "disabled" : ""} aria-label="Previous Pokémon" title="Previous Pokémon (←)">
        <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
      </button>

      <button 
        type="button" 
        id="modal-caught-action" 
        class="modal-action-btn caught ${isCaught ? 'active' : ''}" 
        title="${isCaught ? 'Identified / Caught' : 'Mark Caught'}" 
        data-id="${pokemon.id}"
        aria-pressed="${isCaught}"
        aria-label="Mark Caught">
        <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
        <span>${isCaught ? 'Caught' : 'Mark Caught'}</span>
      </button>

      <button 
        type="button" 
        id="modal-fav-action" 
        class="modal-action-btn fav ${isFav ? 'active' : ''}" 
        title="${isFav ? 'Favorited' : 'Favorite'}" 
        data-id="${pokemon.id}"
        aria-pressed="${isFav}"
        aria-label="Favorite Pokémon">
        <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i>
        <span>${isFav ? 'Saved' : 'Favorite'}</span>
      </button>

      <button 
        type="button" 
        id="modal-team-action" 
        class="modal-action-btn team ${isInTeam ? 'active' : ''}" 
        title="${isInTeam ? 'In Team (Click to remove)' : 'Add to Team'}" 
        data-id="${pokemon.id}"
        aria-pressed="${isInTeam}"
        aria-label="Team Membership">
        <i class="fa-solid ${isInTeam ? 'fa-user-check' : 'fa-user-plus'}" aria-hidden="true"></i>
        <span>${isInTeam ? 'In Team' : 'Add Team'}</span>
      </button>

      <button type="button" id="modal-next-btn" class="modal-step-btn" ${navContext && !navContext.hasNext ? "disabled" : ""} aria-label="Next Pokémon" title="Next Pokémon (→)">
        <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
      </button>
    </div>
  `;

  const floatingContainer = containerElement.parentElement?.querySelector("#modal-floating-game");
  if (floatingContainer) {
    floatingContainer.innerHTML = `
      <div class="game-fab-popover collapsed" id="game-fab-popover" role="menu" aria-label="Select Game or Generation">
        <div class="game-pills-container" id="modal-game-pills">
          ${versionButtonsHtml}
        </div>
      </div>
      <button
        type="button"
        id="game-fab-btn"
        class="game-fab-btn"
        aria-expanded="false"
        aria-controls="game-fab-popover"
        title="Change Game / Generation">
        <i class="fa-solid fa-gamepad" aria-hidden="true"></i>
        <span id="game-fab-label">${getShortGameLabel(selectedGame)}</span>
        <i class="fa-solid fa-chevron-up game-fab-chevron" aria-hidden="true"></i>
      </button>
    `;
    floatingContainer.classList.remove("hidden");
  }

  const cryBtn = containerElement.querySelector("#modal-play-cry");
  if (cryBtn && pokemon.cry) {
    cryBtn.addEventListener("click", () => {
      const audio = new Audio(pokemon.cry);
      audio.volume = 0.6;
      audio.play().catch((err) => console.error("Audio playback error:", err));
    });
  }
}

export function renderTeamGrid(teamList, containerElement, countElement) {
  if (countElement) {
    countElement.textContent = teamList.length;
  }

  if (teamList.length === 0) {
    containerElement.innerHTML = `
      <div class="team-empty-state">
        <p class="empty-title">Your team is empty</p>
        <p class="empty-subtitle">Tap <strong>+ Add to Team</strong> on any Pokémon card to build your roster.</p>
      </div>
    `;
    return;
  }

  const { weaknessCounts, resistanceCounts } = getTeamSynergy(teamList);

  const sharedWeaknesses = Object.entries(weaknessCounts)
    .filter(([_, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1]);

  const topResistances = Object.entries(resistanceCounts)
    .filter(([_, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1]);

  const formatPill = (type, count, isWeak) => `
    <div class="synergy-pill ${isWeak ? 'weakness-pill' : 'resistance-pill'}">
      <span class="type-dot type-${type}">${typeIcon(type)}</span>
      <span class="pill-name">${type}</span>
      <span class="pill-count">${count}×</span>
    </div>
  `;

  const weaknessBadges = sharedWeaknesses.length > 0
    ? sharedWeaknesses.map(([type, count]) => formatPill(type, count, true)).join("")
    : `<p class="synergy-empty-note">No shared team weaknesses ${svgIcon("sparkles", "synergy-sparkle-svg")}</p>`;

  const resistanceBadges = topResistances.length > 0
    ? topResistances.map(([type, count]) => formatPill(type, count, false)).join("")
    : `<p class="synergy-empty-note">No shared team resistances</p>`;

  const filledCardsHtml = teamList
    .map((pokemon) => {
      const typeDots = (pokemon.types || [])
        .map((t) => `<span class="type-dot type-${t}" title="${t}"></span>`)
        .join("");

      const { src: teamImg, fallbacks: teamFallbacks } = thumbImage(
        fixSpriteUrl(pokemon.officialArtwork || pokemon.image), 200, buildSpriteFallbacks(pokemon, "artwork", pokemon.rawName));

      return `
      <div class="team-card" data-id="${pokemon.id}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(pokemon.name)}">
        <button type="button" class="remove-btn" data-id="${pokemon.id}" title="Remove ${escapeHtml(pokemon.name)}" aria-label="Remove ${escapeHtml(pokemon.name)}">&times;</button>
        <div class="team-card-avatar">
          <img src="${teamImg}" data-fallbacks="${escapeHtml(teamFallbacks)}" alt="${escapeHtml(pokemon.name)}" class="team-card-image" loading="lazy" decoding="async" />
        </div>
        <span class="team-card-name">${pokemon.name}</span>
        <div class="team-card-types">${typeDots}</div>
      </div>
    `;
    })
    .join("");

  const emptyCount = Math.max(0, 6 - teamList.length);
  const emptySlotsHtml = Array.from({ length: emptyCount }, () => `
      <div class="team-card team-slot-empty" aria-hidden="true">
        <div class="team-empty-pokeball"></div>
        <span class="team-empty-slot-label">Empty Slot</span>
      </div>
    `).join("");

  const teamCardsHtml = filledCardsHtml + emptySlotsHtml;

  const bstList = teamList
    .filter((p) => p.stats)
    .map((p) => Object.values(p.stats).reduce((acc, v) => acc + v, 0));
  const avgBst = bstList.length > 0
    ? Math.round(bstList.reduce((acc, v) => acc + v, 0) / bstList.length)
    : null;

  containerElement.innerHTML = `
    <div class="team-cards-wrapper">
      ${teamCardsHtml}
    </div>

    <section class="team-synergy-container">
      <div class="synergy-header">
        <div>
          <h3 class="synergy-title">Defensive Synergy</h3>
          <span class="synergy-subtitle">Analysis across 2+ squad members</span>
        </div>
        ${avgBst !== null ? `<span class="bst-tag">Avg BST: <strong>${avgBst}</strong></span>` : ""}
      </div>

      <div class="synergy-columns">
        <div class="synergy-card">
          <div class="synergy-card-header">
            <span class="status-indicator alert"></span>
            <h4>Shared Weaknesses</h4>
          </div>
          <div class="synergy-pills-wrap">
            ${weaknessBadges}
          </div>
        </div>

        <div class="synergy-card">
          <div class="synergy-card-header">
            <span class="status-indicator safe"></span>
            <h4>Key Resistances</h4>
          </div>
          <div class="synergy-pills-wrap">
            ${resistanceBadges}
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderError(message, containerElement) {
  containerElement.innerHTML = `<p class="error-message">${svgIcon("error", "icon-error")} <span>${escapeHtml(message)}</span></p>`;
}
