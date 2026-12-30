import { cn } from "@/lib/utils";

/**
 * One storefront, drawn once, that goes from empty unit to opening night.
 * `stage` is the index into STORY_STEPS.
 */

const FADE =
  "transition-opacity duration-700 ease-out motion-reduce:transition-none";

const MOVE =
  "transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";

const SKY = ["#dfe8e2", "#e6ebdf", "#ecebd9", "#f0e6d0", "#ecd3b4", "#1d3a34"];

function fade(visible: boolean) {
  return cn(FADE, visible ? "opacity-100" : "opacity-0");
}

function Skyline({ night }: { night: boolean }) {
  return (
    <g
      className="transition-[fill] duration-1000 motion-reduce:transition-none"
      style={{ fill: night ? "#17302a" : "#c9d3c8" }}
    >
      <path d="M-90 540V288h50v42h86v-52h58v52h40V214h74v116h36v-70h88v70h60V236h64v94h48v-44h70v44h60V246h62v84h144v210z" />
    </g>
  );
}

function Neighbours({ night }: { night: boolean }) {
  const glass = night ? "#e8c987" : "#8fa398";

  return (
    <g>
      <rect x="-90" y="262" width="212" height="280" fill={night ? "#3a4a41" : "#d8cdb9"} />
      <rect x="-90" y="252" width="220" height="14" fill={night ? "#2c3a32" : "#c4b79f"} />
      {[-66, 0, 66].map((x) => (
        <rect key={x} x={x} y="300" width="38" height="62" rx="2" fill={glass} opacity="0.75" />
      ))}
      <rect x="-78" y="412" width="182" height="128" fill={night ? "#26332c" : "#a99c86"} />
      <rect x="-66" y="424" width="158" height="116" fill={glass} opacity="0.55" />

      <rect x="638" y="286" width="212" height="256" fill={night ? "#41493d" : "#cfc5a9"} />
      <rect x="630" y="276" width="220" height="14" fill={night ? "#2f372d" : "#b8ad8e"} />
      {[664, 728, 792].map((x) => (
        <rect key={x} x={x} y="322" width="38" height="56" rx="2" fill={glass} opacity="0.75" />
      ))}
      <rect x="662" y="424" width="170" height="116" fill={night ? "#28302a" : "#9d957b"} />
    </g>
  );
}

const BRICKS: Array<[number, number]> = [
  [140, 196], [150, 232], [136, 286], [142, 348], [136, 402], [144, 462], [138, 508],
  [596, 192], [606, 240], [602, 300], [608, 366], [600, 420], [606, 486],
];

function Interior({ lit }: { lit: boolean }) {
  return (
    <g>
      <rect x="172" y="286" width="428" height="196" fill={lit ? "#f3c777" : "#5b6a5d"} className="transition-[fill] duration-1000 motion-reduce:transition-none" />
      {/* back bar */}
      <rect x="182" y="340" width="190" height="6" fill="#7a4b2c" />
      <rect x="182" y="372" width="190" height="6" fill="#7a4b2c" />
      {[190, 206, 222, 244, 262, 284, 300, 322, 344].map((x, i) => (
        <rect key={x} x={x} y={i % 2 ? 320 : 324} width="8" height={i % 2 ? 20 : 16} rx="2" fill={["#315748", "#a3452f", "#e9dcc0"][i % 3]} />
      ))}
      {[196, 218, 236, 270, 292, 312, 336].map((x, i) => (
        <rect key={x} x={x} y={i % 2 ? 356 : 352} width="9" height={i % 2 ? 16 : 20} rx="2" fill={["#e9dcc0", "#315748", "#c98a3a"][i % 3]} />
      ))}
      {/* counter and stools */}
      <rect x="172" y="428" width="200" height="54" fill="#8a5735" />
      <rect x="172" y="422" width="200" height="9" fill="#5e3a22" />
      {[204, 252, 300, 348].map((x) => (
        <g key={x} fill="#2a231c">
          <rect x={x - 11} y="446" width="22" height="6" rx="3" />
          <rect x={x - 1.5} y="452" width="3" height="30" />
        </g>
      ))}
      {/* two-top by the right window */}
      <rect x="506" y="436" width="66" height="6" rx="2" fill="#5e3a22" />
      <rect x="537" y="442" width="4" height="40" fill="#2a231c" />
      <rect x="494" y="420" width="6" height="62" rx="2" fill="#2a231c" />
      <rect x="578" y="420" width="6" height="62" rx="2" fill="#2a231c" />
      {/* pendants */}
      {[222, 272, 322, 538].map((x) => (
        <g key={x}>
          <rect x={x - 0.75} y="286" width="1.5" height="18" fill="#2a231c" />
          <path d={`M${x - 11} 314a11 11 0 0 1 22 0z`} fill="#233f34" />
          <circle cx={x} cy="315" r="4" fill={lit ? "#fff3cf" : "#cfc7a8"} />
        </g>
      ))}
    </g>
  );
}

function KraftPaper({ x, width, seams }: { x: number; width: number; seams: number[] }) {
  return (
    <g>
      <rect x={x} y="286" width={width} height="196" fill="#d9bb8c" />
      {seams.map((seam) => (
        <rect key={seam} x={seam} y="286" width="1.5" height="196" fill="#b8955f" />
      ))}
      <rect x={x} y="382" width={width} height="1.5" fill="#c4a26d" />
      {[x + 8, x + width - 30].map((tape) => (
        <rect key={tape} x={tape} y="290" width="22" height="7" fill="#f4ead2" opacity="0.85" />
      ))}
    </g>
  );
}

export default function Storefront({ stage }: { stage: number }) {
  const night = stage === 5;
  const papered = stage === 1 || stage === 2;
  const signUp = stage >= 4;

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMax slice"
      viewBox="-90 104 940 516"
    >
      <rect
        x="-90"
        width="940"
        height="620"
        className="transition-[fill] duration-1000 motion-reduce:transition-none"
        style={{ fill: SKY[stage] }}
      />
      <Skyline night={night} />
      <Neighbours night={night} />

      {/* roof exhaust: arrives with the kitchen plans */}
      <g className={cn(MOVE, FADE, stage >= 2 ? "opacity-100" : "translate-y-10 opacity-0")}>
        <rect x="500" y="122" width="34" height="56" fill="#9aa59b" />
        <rect x="492" y="112" width="50" height="14" rx="2" fill="#7f8b81" />
        <rect x="548" y="146" width="44" height="32" fill="#b3bbb0" />
        <path d="M554 154h32M554 162h32M554 170h32" stroke="#7f8b81" strokeWidth="2" />
      </g>

      {/* building */}
      <rect x="130" y="176" width="512" height="366" fill={night ? "#8f5a43" : "#c58669"} className="transition-[fill] duration-1000 motion-reduce:transition-none" />
      {BRICKS.map(([x, y]) => (
        <g key={`${x}-${y}`} fill={night ? "#7a4a36" : "#b17256"}>
          <rect x={x} y={y} width="16" height="6" rx="1" />
          <rect x={x + 9} y={y + 9} width="16" height="6" rx="1" />
        </g>
      ))}
      <rect x="120" y="166" width="532" height="16" fill={night ? "#b9ac90" : "#d3bf9b"} />
      <rect x="130" y="182" width="512" height="6" fill="#17211c" opacity="0.14" />

      {/* shopfront */}
      <rect x="160" y="204" width="452" height="338" fill="#26463a" />
      <Interior lit={night} />

      {/* empty unit */}
      <g className={fade(stage === 0)}>
        <rect x="172" y="286" width="428" height="196" fill="#33403a" />
        <path d="M172 286l70 196M300 286l70 196M480 286l60 196" stroke="#46554d" strokeWidth="16" opacity="0.5" />
      </g>

      {/* papered windows */}
      <g className={fade(papered)}>
        <KraftPaper x={172} width={200} seams={[238, 306]} />
        <KraftPaper x={486} width={114} seams={[544]} />
      </g>
      {/* call stage: the left paper is down, the right one is still up */}
      <g className={fade(stage === 3)}>
        <KraftPaper x={486} width={114} seams={[544]} />
      </g>

      {/* joinery over the glass */}
      <g fill="#26463a">
        <rect x="160" y="274" width="452" height="13" />
        <rect x="160" y="286" width="12" height="256" />
        <rect x="372" y="286" width="16" height="256" />
        <rect x="470" y="286" width="16" height="256" />
        <rect x="600" y="286" width="12" height="256" />
        <rect x="160" y="482" width="228" height="60" />
        <rect x="470" y="482" width="142" height="60" />
        <rect x="269" y="286" width="5" height="196" />
      </g>
      <g fill="none" stroke="#3c6454" strokeWidth="2">
        <rect x="180" y="494" width="82" height="36" />
        <rect x="282" y="494" width="82" height="36" />
        <rect x="494" y="494" width="98" height="36" />
      </g>

      {/* lease poster, taped outside the glass */}
      <g className={fade(stage === 0)}>
        <rect x="206" y="340" width="132" height="84" rx="3" fill="#fffdf8" />
        <rect x="206" y="340" width="132" height="20" rx="3" fill="#a3452f" />
        <text x="272" y="355" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fffdf8">AVAILABLE</text>
        <text x="272" y="390" textAnchor="middle" fontSize="19" fontWeight="700" fill="#17211c">For lease</text>
        <text x="272" y="410" textAnchor="middle" fontSize="11" fontWeight="500" fill="#4e584f">2,400 sq ft</text>
      </g>

      {/* door */}
      <rect x="388" y="286" width="82" height="256" fill="#315748" />
      <rect x="400" y="300" width="58" height="168" fill={night ? "#f3c777" : stage === 0 ? "#33403a" : "#76877a"} className="transition-[fill] duration-1000 motion-reduce:transition-none" />
      <rect x="400" y="484" width="58" height="44" fill="none" stroke="#4b7564" strokeWidth="2" />
      <rect x="450" y="396" width="5" height="34" rx="2.5" fill="#e0b65c" />

      {/* permit card on the door */}
      <g className={cn(MOVE, FADE, stage >= 1 && stage <= 3 ? "opacity-100" : "-translate-y-3 opacity-0")}>
        <rect x="406" y="318" width="42" height="56" rx="1.5" fill="#f2c14e" />
        <text x="427" y="332" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#17211c">PERMIT</text>
        <path d="M412 340h30M412 347h30M412 354h22M412 361h26" stroke="#7a5513" strokeWidth="2" />
      </g>
      {/* liquor notice in the window */}
      <g className={cn(MOVE, FADE, stage === 2 || stage === 3 ? "opacity-100" : "-translate-y-3 opacity-0")}>
        <rect x="512" y="334" width="62" height="78" rx="1.5" fill="#fffdf8" />
        <text x="543" y="350" textAnchor="middle" fontSize="9" fontWeight="700" fill="#a3452f">NOTICE</text>
        <text x="543" y="362" textAnchor="middle" fontSize="7" fontWeight="600" fill="#17211c">Alcohol license</text>
        <path d="M520 372h46M520 380h46M520 388h34M520 396h40" stroke="#b9b2a2" strokeWidth="2" />
      </g>

      {/* sign band: ghost letters, then the new sign */}
      <rect x="160" y="204" width="452" height="58" fill="#1c352b" />
      <g className={fade(!signUp)} fill="#2d4b3e">
        <rect x="286" y="222" width="24" height="24" rx="2" />
        <rect x="318" y="222" width="18" height="24" rx="2" />
        <rect x="346" y="222" width="28" height="24" rx="2" />
        <rect x="384" y="222" width="20" height="24" rx="2" />
        <rect x="414" y="222" width="26" height="24" rx="2" />
        <rect x="450" y="222" width="20" height="24" rx="2" />
      </g>
      <g className={cn(MOVE, FADE, signUp ? "opacity-100" : "-translate-y-6 opacity-0")}>
        <text
          x="392"
          y="248"
          textAnchor="middle"
          fontSize="42"
          fontWeight="700"
          letterSpacing="14"
          fill={night ? "#fff0c4" : "#f6f1e9"}
        >
          KOZO
        </text>
      </g>

      {/* awning */}
      <g
        className={MOVE}
        style={{
          transform: signUp ? "scaleY(1)" : "scaleY(0)",
          transformOrigin: "386px 262px",
        }}
      >
        {Array.from({ length: 14 }, (_, i) => {
          const x = 148 + i * 34;

          return (
            <path
              key={x}
              d={`M${x + 6} 262h${i === 13 ? 28 : 34}l${i === 13 ? 6 : 0} 38a17 10 0 0 1-34 0z`}
              fill={i % 2 ? "#f6f1e9" : "#a3452f"}
            />
          );
        })}
      </g>

      {/* opening soon */}
      <g className={fade(stage === 4)}>
        <rect x="190" y="372" width="164" height="40" rx="3" fill="#fffdf8" />
        <text x="272" y="398" textAnchor="middle" fontSize="19" fontWeight="700" fill="#17211c">Opening soon</text>
      </g>

      {/* sidewalk */}
      <rect x="-90" y="540" width="940" height="80" fill={night ? "#3b443c" : "#cfc7b6"} className="transition-[fill] duration-1000 motion-reduce:transition-none" />
      <rect x="-90" y="540" width="940" height="5" fill="#17211c" opacity="0.18" />
      <path d="M-52 545l-52 75M96 545l-34 75M250 545l-14 75M404 545v75M556 545l14 75M700 545l34 75M812 545l50 75" stroke="#17211c" strokeOpacity="0.12" strokeWidth="2" />
      <g className={fade(night)}>
        <path d="M166 545h212l26 75H128zM484 545h124l40 75H476z" fill="#f3c777" opacity="0.28" />
        <path d="M392 545h74l12 75h-98z" fill="#f3c777" opacity="0.4" />
      </g>

      {/* build-out kit */}
      <g className={cn(MOVE, FADE, stage === 1 || stage === 2 ? "opacity-100" : "translate-y-3 opacity-0")}>
        <g stroke="#c98a3a" strokeWidth="6" strokeLinecap="round">
          <path d="M628 566l-34-330M654 566l-34-330" />
          <path d="M600 270h24M604 312h25M608 354h26M613 396h25M617 438h26M621 480h26M626 522h25" strokeWidth="4" />
        </g>
        <g>
          <rect x="150" y="548" width="136" height="9" fill="#d3a566" />
          <rect x="158" y="539" width="136" height="9" fill="#c4935a" />
          <rect x="150" y="530" width="136" height="9" fill="#ddb277" />
          <rect x="164" y="557" width="10" height="8" fill="#6b4a2a" />
          <rect x="258" y="557" width="10" height="8" fill="#6b4a2a" />
        </g>
        <path d="M322 566l10-36h10l10 36z" fill="#d9632e" />
        <path d="M327 550h20l2.500 8h-25z" fill="#fffdf8" />
        <rect x="314" y="564" width="46" height="6" rx="2" fill="#b24d20" />
      </g>

      {/* equipment delivery while the owner is on site */}
      <g className={cn(MOVE, FADE, stage === 3 ? "opacity-100" : "translate-x-6 opacity-0")}>
        <rect x="520" y="478" width="78" height="88" fill="#d3a566" />
        <path d="M520 478h78v88h-78zM520 508h78M520 538h78" fill="none" stroke="#a87b42" strokeWidth="4" />
        <rect x="604" y="512" width="52" height="54" fill="#ddb277" />
        <path d="M604 512h52v54h-52zM604 512l52 54" fill="none" stroke="#a87b42" strokeWidth="4" />
      </g>

      {/* planters and sandwich board */}
      <g className={cn(MOVE, FADE, signUp ? "opacity-100" : "translate-y-3 opacity-0")}>
        {[176, 604].map((x) => (
          <g key={x}>
            <path d={`M${x - 24} 522c-10-22 4-40 14-30 2-20 20-20 22 0 12-8 22 10 12 30z`} fill="#3f7a5c" />
            <path d={`M${x - 25} 522h50l-6 44h-38z`} fill="#17211c" />
          </g>
        ))}
      </g>
      <g className={cn(MOVE, FADE, night ? "opacity-100" : "translate-y-3 opacity-0")}>
        <path d="M494 570l6-62h44l6 62z" fill="#17211c" />
        <path d="M501 562l4.500-48h33l4.500 48z" fill="#2f3d35" />
        <text x="522" y="536" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff0c4">Now</text>
        <text x="522" y="552" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff0c4">open</text>
      </g>
    </svg>
  );
}
