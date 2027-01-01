import { useEffect, useState, type KeyboardEvent } from "react";

import { levelAsset, levelAssetFallback } from "@/lib/level-assets";
import {
  DESCRIPTIONS,
  DESCRIPTION_TITLES,
  GAME_TITLES,
  LEVEL_RANGES,
  LIST_TITLES,
  MY_LEVEL_TITLES,
  PAGE_COLORS,
  TAB_KEYS,
  TAB_LABELS,
  displayLevels,
  gameTitleIndex,
  markerPercent,
  progressPercent,
  CURRENT_EXPERIENCE,
  NEXT_LEVEL_EXPERIENCE,
  PAGE_TITLE,
  levelLabel,
  type LevelData,
} from "@/lib/level";

import { SvgaCanvas } from "./SvgaCanvas";

const AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><rect width="110" height="110" fill="#d9d2cc"/><circle cx="55" cy="44" r="20" fill="#fff"/><path d="M15 110c0-24 18-38 40-38s40 14 40 38z" fill="#fff"/></svg>',
  );

const bg = (name: string) => ({ backgroundImage: `url(${levelAsset(name)})` });

function setAssetFallback(event: React.SyntheticEvent<HTMLImageElement>, name: string) {
  const image = event.currentTarget;
  if (image.dataset.fallback !== "true") {
    image.dataset.fallback = "true";
    image.src = levelAssetFallback(name);
  }
}

const onActivate = (run: () => void) => (event: KeyboardEvent) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    run();
  }
};

type Props = {
  tab: number;
  onTabChange: (tab: number) => void;
  levels: LevelData;
  avatar?: string;
};

export function LevelPage({ tab, onTabChange, levels, avatar }: Props) {
  const [effect, setEffect] = useState<{ index: number; range: string } | null>(null);
  const isGame = tab === 3;
  const info = levels[TAB_KEYS[tab] ?? "wealth"];
  const shown = displayLevels(tab, info);
  const listTitles = isGame ? LIST_TITLES : LIST_TITLES.filter((_, i) => i !== 1);
  const marker = `${markerPercent(info)}%`;

  useEffect(() => {
    document.body.style.overflow = effect ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [effect]);

  useEffect(() => setEffect(null), [tab]);

  // Fetch the other tabs' backgrounds up front so switching tabs never flashes an empty card.
  useEffect(() => {
    for (let i = 0; i < TAB_KEYS.length; i++) {
      for (const name of [`header-${i}.png`, `card-${i}.png`, `progress-${i}.png`]) {
        new Image().src = levelAsset(name);
      }
    }
  }, []);

  return (
    <div className="lvl" dir="rtl" lang="ar" style={{ backgroundColor: PAGE_COLORS[tab] }}>
      <div className="page pageIndex" style={{ backgroundColor: PAGE_COLORS[tab] }}>
        <div className="headerBg" style={bg(`header-${tab}.png`)}>
          <div id="title">
            <button
              type="button"
              className="back"
              aria-label="رجوع"
              style={bg("back.png")}
              onClick={() => window.history.back()}
            />
            <div className="title_mid">
              <span>{PAGE_TITLE}</span>
            </div>
          </div>

          <div className="scroll">
            <div className="tab" role="tablist">
              {TAB_LABELS.map((label, i) => (
                <span
                  key={label}
                  role="tab"
                  tabIndex={0}
                  aria-selected={tab === i}
                  className={tab === i ? "tabSelect" : ""}
                  onClick={() => onTabChange(i)}
                  onKeyDown={onActivate(() => onTabChange(i))}
                >
                  {label}
                </span>
              ))}
            </div>

            <div className="level_card" style={bg(`card-${tab}.png`)}>
              <div className="level_card_heard">
                <div className="heard_left">
                  <img src={avatar ?? AVATAR} alt="" />
                  <div className="heard_left_bg" style={bg("lv-badge.png")}>
                    <span>{levelLabel(shown.level)}</span>
                  </div>
                </div>
                <div className="heard_right">
                  <h2>
                    {isGame
                      ? GAME_TITLES[gameTitleIndex(info)]
                      : `${MY_LEVEL_TITLES[tab]} LV.${info.level}`}
                  </h2>
                  <div className="heard_progress_box">
                    <div
                      className="heard_progress"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(progressPercent(info))}
                    >
                      <div
                        className="heard_progress_show"
                        style={{ width: `${progressPercent(info)}%`, ...bg(`progress-${tab}.png`) }}
                      />
                      <div
                        className="heard_ellipse"
                        style={{ insetInlineStart: marker, ...bg("ellipse.png") }}
                      />
                    </div>
                  </div>
                  {shown.level < 100 && (
                    <div className="heard_level_box">
                      <span>{levelLabel(shown.level)}</span>
                      <span>{levelLabel(shown.next)}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="level_card_bottom">
                <div className="bottom_box">
                  <h3>{info.current}</h3>
                  <span>{CURRENT_EXPERIENCE}</span>
                </div>
                <div className="hr" style={bg("hr.png")} />
                <div className="bottom_box">
                  <h3>{info.next}</h3>
                  <span>{NEXT_LEVEL_EXPERIENCE}</span>
                </div>
              </div>
            </div>

            <h1>{DESCRIPTION_TITLES[tab]}</h1>
            <p>{DESCRIPTIONS[tab]}</p>

            <ul className={isGame ? "game_level_list" : ""}>
              <li className="level_list_top">
                {listTitles.map((title) => (
                  <span key={title}>{title}</span>
                ))}
              </li>
              {LEVEL_RANGES.map((range, i) => {
                const open = () => setEffect({ index: i, range });
                return (
                  <li key={range} className={i === LEVEL_RANGES.length - 1 ? "last" : ""}>
                    <span>{range}</span>
                    {isGame && (
                      <div className="game_title_box">
                        <img src={levelAsset(`game-title-${i}.png`)} onError={(event) => setAssetFallback(event, `game-title-${i}.png`)} alt="" />
                        <span>{GAME_TITLES[i + 1]}</span>
                      </div>
                    )}
                    <div className={isGame ? "img_box img_box_game" : "img_box"}>
                      <img
                        src={levelAsset(`icon-${tab}-${i}.png`)}
                        onError={(event) => setAssetFallback(event, `icon-${tab}-${i}.png`)}
                        alt={`أيقونة المستوى ${range}`}
                      />
                    </div>
                    {i === 0 ? (
                      <div className="img_box_effect">
                        <span>- -</span>
                      </div>
                    ) : (
                      <div
                        className="img_box_effect clickable"
                        role="button"
                        tabIndex={0}
                        aria-label={`تشغيل تأثير الدخول للمستوى ${range}`}
                        onClick={open}
                        onKeyDown={onActivate(open)}
                      >
                        <img src={levelAsset(`effect-${tab}-${i}.png`)} onError={(event) => setAssetFallback(event, `effect-${tab}-${i}.png`)} alt="" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {effect && (
          <div className="hide dialog" role="dialog" aria-modal="true">
            <div
              className="dialog"
              onClick={(event) => {
                if (event.target === event.currentTarget) setEffect(null);
              }}
            >
              <div className="content">
                <div className="title">
                  {effect.range} {LIST_TITLES[2]}
                </div>
                <SvgaCanvas url={levelAsset(`anim-${tab}-${effect.index}.svga`)} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
