"use client";

import { useEffect, useState } from "react";

const faces = [
  "New Restaurant Openings",
  "Mobile Food Facilities",
  "Catering/Event Services",
  "Restaurant Expansions",
];

const FACE_COUNT = faces.length;
const INTERVAL_MS = 4000;

const anglePerFace = 360 / FACE_COUNT;

type TextPrismProps = {
  className?: string;
};

export default function TextPrism({ className = "" }: TextPrismProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((prev) => prev + 1);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  const rotation = -(index * anglePerFace);

  return (
    <span
      aria-hidden="true"
      className={`block whitespace-nowrap ${className}`}
      style={{
        height: "1.24em",
        lineHeight: "1.24em",
        perspective: "800px",
        perspectiveOrigin: "left center",
        clipPath: "inset(-12% -6% -16% -6%)",
      }}
    >
      <span
        className="block"
        style={{
          transformStyle: "preserve-3d",
          transition: "transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
          transform: `rotateX(${rotation}deg)`,
          transformOrigin: "center center",
          height: "1.24em",
          position: "relative",
        }}
      >
        {faces.map((text, i) => {
          const faceRotation = i * anglePerFace;
          return (
            <span
              key={i}
              className="block"
              style={{
                position: i === 0 ? "relative" : "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "1.24em",
                lineHeight: "1.24em",
                backfaceVisibility: "hidden",
                transform: `rotateX(${faceRotation}deg) translateZ(0.62em)`,
              }}
            >
              {text}
            </span>
          );
        })}
      </span>
    </span>
  );
}
