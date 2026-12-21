export type OpticalFilterSvgProps = {
  filterId: string;
  width: number;
  height: number;
  /** Enable 3-channel Cauchy RGB chromatic dispersion (defaults to true). */
  chromatic?: boolean;
  scaleR?: number;
  scaleG?: number;
  scaleB?: number;
  stdDeviation?: number;
};

/**
 * Shared hidden SVG `<filter>` template consumed by `createSdfOpticalEngine`:
 * - Single source of truth for Snell displacement + Cauchy RGB chromatic dispersion
 *   + interior soft frosted blur mask (`data-part` hooks bound by `liquidOpticsEngine`).
 */
export function OpticalFilterSvg({
  filterId,
  width,
  height,
  chromatic = true,
  scaleR = 24,
  scaleG = 20,
  scaleB = 16,
  stdDeviation = 1.2,
}: OpticalFilterSvgProps) {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: "absolute", pointerEvents: "none" }}
      aria-hidden="true"
    >
      <filter
        id={filterId}
        data-part="optical"
        filterUnits="userSpaceOnUse"
        x="0"
        y="0"
        width={width}
        height={height}
        colorInterpolationFilters="sRGB"
      >
        <feImage
          data-part="normalMap"
          result="normal"
          x="0"
          y="0"
          width={width}
          height={height}
          preserveAspectRatio="none"
        />
        {chromatic ? (
          <>
            <feDisplacementMap
              data-part="dispR"
              in="SourceGraphic"
              in2="normal"
              scale={scaleR}
              xChannelSelector="R"
              yChannelSelector="G"
              result="rawR"
            />
            <feDisplacementMap
              data-part="dispG"
              in="SourceGraphic"
              in2="normal"
              scale={scaleG}
              xChannelSelector="R"
              yChannelSelector="G"
              result="rawG"
            />
            <feDisplacementMap
              data-part="dispB"
              in="SourceGraphic"
              in2="normal"
              scale={scaleB}
              xChannelSelector="R"
              yChannelSelector="G"
              result="rawB"
            />
            <feColorMatrix
              in="rawR"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="chR"
            />
            <feColorMatrix
              in="rawG"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="chG"
            />
            <feColorMatrix
              in="rawB"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="chB"
            />
            <feComposite
              in="chR"
              in2="chG"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="1"
              k4="0"
              result="chRG"
            />
            <feComposite
              in="chRG"
              in2="chB"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="1"
              k4="0"
              result="sharpDisp"
            />
          </>
        ) : (
          <feDisplacementMap
            data-part="dispG"
            in="SourceGraphic"
            in2="normal"
            scale={scaleG}
            xChannelSelector="R"
            yChannelSelector="G"
            result="sharpDisp"
          />
        )}
        <feGaussianBlur
          data-part="diffuse"
          in="sharpDisp"
          stdDeviation={stdDeviation}
          result="softDisp"
        />
        <feColorMatrix
          in="normal"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0"
          result="centerMask"
        />
        <feComposite in="softDisp" in2="centerMask" operator="in" result="centerGlass" />
        <feMerge>
          <feMergeNode in="sharpDisp" />
          <feMergeNode in="centerGlass" />
        </feMerge>
      </filter>
    </svg>
  );
}
