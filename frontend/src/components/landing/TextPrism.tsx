"use client";

import { useEffect, useState } from "react";

const faces = [
  "Pre-Opening Restaurants",
  "New Restaurant Openings",
  "Catering/Event Services",
  "Mobile Food Facilities",
];

const FACE_COUNT = faces.length;
const INTERVAL_MS = 4000;

const anglePerFace = 360 / FACE_COUNT;

export default function TextPrism() {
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
      className="block md:whitespace-nowrap"
      style={{
        height: "1.3em",
        lineHeight: "1.3em",
        perspective: "800px",
        perspectiveOrigin: "left center",
        clipPath: "inset(-5% -5% -5% -5%)",
      }}
    >
      <span
        className="block text-slate-900"
        style={{
          transformStyle: "preserve-3d",
          transition: "transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
          transform: `rotateX(${rotation}deg)`,
          transformOrigin: "center center",
          height: "1.3em",
          position: "relative",
        }}
      >
        {faces.map((text, i) => {
          const faceRotation = i * anglePerFace;
          return (
            <span
              key={i}
              className="block text-slate-900"
              style={{
                position: i === 0 ? "relative" : "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "1.3em",
                lineHeight: "1.3em",
                backfaceVisibility: "hidden",
                transform: `rotateX(${faceRotation}deg) translateZ(0.65em)`,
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
