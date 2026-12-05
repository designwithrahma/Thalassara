import * as THREE from "three";

/** Shared uniforms for every underwater-patched material (updated once per frame). */
export const UW = {
  uTime: { value: 0 },
  uDetail: { value: null as THREE.Texture | null },
};

export interface PatchOpts {
  /** triplanar detail frequency (0 = off) */
  tri?: number;
  /** triplanar contrast 0..1 */
  triAmt?: number;
  /** algae / marine growth 0..1 */
  moss?: number;
  /** caustic light 0..1 */
  caustic?: number;
}

/**
 * Adds three cheap, world-space effects to a MeshStandardMaterial:
 *  - triplanar stone/sand detail (no UVs needed for procedural architecture)
 *  - algae growth on upward facing / low surfaces
 *  - animated caustics that modulate only direct (sunlit, un-shadowed) light
 * All materials share one program; options are uniforms.
 */
export function patchMaterial<T extends THREE.MeshStandardMaterial>(mat: T, o: PatchOpts = {}): T {
  const tri = o.tri ?? 0.28;
  const triAmt = o.triAmt ?? 0.8;
  const moss = o.moss ?? 0.5;
  const caustic = o.caustic ?? 1;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = UW.uTime;
    shader.uniforms.uDetail = UW.uDetail;
    shader.uniforms.uTri = { value: tri };
    shader.uniforms.uTriAmt = { value: triAmt };
    shader.uniforms.uMoss = { value: moss };
    shader.uniforms.uCaustic = { value: caustic };

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vUwPos;\nvarying vec3 vUwN;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 uwLp = vec4( transformed, 1.0 );
          vec3 uwLn = objectNormal;
          #ifdef USE_INSTANCING
            uwLp = instanceMatrix * uwLp;
            uwLn = mat3( instanceMatrix ) * uwLn;
          #endif
          vUwPos = ( modelMatrix * uwLp ).xyz;
          vUwN = normalize( mat3( modelMatrix ) * uwLn );
        }`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vUwPos;
        varying vec3 vUwN;
        uniform float uTime;
        uniform sampler2D uDetail;
        uniform float uTri;
        uniform float uTriAmt;
        uniform float uMoss;
        uniform float uCaustic;

        float uwCaustic( vec2 uv, float t ) {
          // tileable caustic network (Dave Hoskins / "joltz0r" style) - the -250 offset keeps the maths well conditioned
          vec2 p = mod( uv * 6.28318, 6.28318 ) - 250.0;
          vec2 i = p;
          float c = 1.0;
          float inten = 0.005;
          for ( int n = 0; n < 3; n++ ) {
            float tt = t * ( 1.0 - ( 3.5 / float( n + 1 ) ) );
            i = p + vec2( cos( tt - i.x ) + sin( tt + i.y ), sin( tt - i.y ) + cos( tt + i.x ) );
            float sx = sin( i.x + tt );
            float cy = cos( i.y + tt );
            sx = sign( sx + 1e-5 ) * max( abs( sx ), 0.02 );
            cy = sign( cy + 1e-5 ) * max( abs( cy ), 0.02 );
            c += 1.0 / length( vec2( p.x / ( sx / inten ), p.y / ( cy / inten ) ) );
          }
          c /= 3.0;
          c = 1.17 - pow( c, 1.4 );
          return min( pow( abs( c ), 8.0 ), 1.6 );
        }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if ( uTri > 0.0 ) {
          vec3 uwW = pow( abs( normalize( vUwN ) ), vec3( 4.0 ) );
          uwW /= ( uwW.x + uwW.y + uwW.z );
          vec3 uwP = vUwPos * uTri;
          float uwT = texture2D( uDetail, uwP.zy ).r * uwW.x
                    + texture2D( uDetail, uwP.xz ).r * uwW.y
                    + texture2D( uDetail, uwP.xy ).r * uwW.z;
          diffuseColor.rgb *= mix( 1.0, mix( 0.5, 1.45, uwT ), uTriAmt );
        }`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if ( uMoss > 0.0 ) {
          vec3 uwWn = inverseTransformDirection( normal, viewMatrix );
          float uwUp = clamp( uwWn.y, 0.0, 1.0 );
          float uwLow = 1.0 - smoothstep( 0.2, 3.2, vUwPos.y );
          float uwNoise = texture2D( uDetail, vUwPos.xz * 0.09 ).r;
          float uwM = clamp( ( uwUp * 0.55 + uwLow * 0.75 ) * ( 0.55 + uwNoise ) - 0.25, 0.0, 1.0 ) * uMoss;
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.07, 0.24, 0.17 ), uwM );
        }`
      )
      .replace(
        "#include <opaque_fragment>",
        `if ( uCaustic > 0.0 ) {
          vec3 uwCn = inverseTransformDirection( normal, viewMatrix );
          float uwFacing = clamp( uwCn.y * 0.7 + 0.35, 0.0, 1.0 );
          float uwDepth = exp( - max( vUwPos.y, 0.0 ) * 0.035 );
          float uwBreak = 0.55 + 0.9 * texture2D( uDetail, vUwPos.xz * 0.037 ).r;
          float uwC = uwCaustic( vUwPos.xz * 0.27, uTime * 0.6 ) * uwBreak;
          outgoingLight += reflectedLight.directDiffuse * uwC * uwFacing * uwDepth * uCaustic * 1.5;
        }
        // Beer-Lambert absorption: warm wavelengths disappear first with optical distance.
        float uwDistance = length( cameraPosition - vUwPos );
        outgoingLight *= exp( -vec3(0.009, 0.0028, 0.0014) * uwDistance );
        #include <opaque_fragment>`
      );
  };
  return mat;
}
