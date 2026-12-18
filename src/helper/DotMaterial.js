import { MeshBasicMaterial, ShaderLib, UniformsUtils } from 'three';

let _sharedDotMaterial = null;

export class DotMaterial extends MeshBasicMaterial {

	constructor( options ) {

		super( options );
		this.type = 'WiggleDotMaterial';

		// Indispensable dans Three.js récent pour initialiser clippingPlanes, diffuse, opacity, etc.
		this.uniforms = UniformsUtils.clone( ShaderLib.basic.uniforms );
		if ( options && options.color !== undefined ) this.uniforms.diffuse.value.set( options.color );
		if ( options && options.opacity !== undefined ) this.uniforms.opacity.value = options.opacity;

		this.vertexShader = /* glsl */ `
			#include <common>
			#include <batching_pars_vertex>
			#include <uv_pars_vertex>
			#include <envmap_pars_vertex>
			#include <color_pars_vertex>
			#include <fog_pars_vertex>
			#include <morphtarget_pars_vertex>
			#include <skinning_pars_vertex>
			#include <logdepthbuf_pars_vertex>
			#include <clipping_planes_pars_vertex>
			varying vec2 vvUv;
			void main() {
				#include <uv_vertex>
				#include <color_vertex>
				#include <morphcolor_vertex>
				#include <batching_vertex>
				#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
					#include <beginnormal_vertex>
					#include <morphnormal_vertex>
					#include <skinbase_vertex>
					#include <skinnormal_vertex>
					#include <defaultnormal_vertex>
				#endif
				#include <begin_vertex>
				#include <morphtarget_vertex>
				#include <skinning_vertex>
				#include <project_vertex>
				#include <logdepthbuf_vertex>
				#include <clipping_planes_vertex>
				#include <worldpos_vertex>
				#include <envmap_vertex>
				#include <fog_vertex>

				vvUv = uv;
			}
		`;

		this.fragmentShader = /* glsl */ `
			uniform vec3 diffuse;
			uniform float opacity;
			#ifndef FLAT_SHADED
			varying vec3 vNormal;
			#endif
			#include <common>
			#include <dithering_pars_fragment>
			#include <color_pars_fragment>
			#include <uv_pars_fragment>
			#include <map_pars_fragment>
			#include <alphamap_pars_fragment>
			#include <alphatest_pars_fragment>
			#include <alphahash_pars_fragment>
			#include <aomap_pars_fragment>
			#include <lightmap_pars_fragment>
			#include <envmap_common_pars_fragment>
			#include <envmap_pars_fragment>
			#include <fog_pars_fragment>
			#include <specularmap_pars_fragment>
			#include <logdepthbuf_pars_fragment>
			#include <clipping_planes_pars_fragment>
			varying vec2 vvUv;
			void main() {
				vec4 diffuseColor = vec4( diffuse, opacity );
				#include <clipping_planes_fragment>
				#include <logdepthbuf_fragment>
				#include <map_fragment>
				#include <color_fragment>
				#include <alphamap_fragment>
				#include <alphatest_fragment>
				#include <alphahash_fragment>
				#include <specularmap_fragment>
				ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
				#ifdef USE_LIGHTMAP
					vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
					reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
				#else
					reflectedLight.indirectDiffuse += vec3( 1.0 );
				#endif
				#include <aomap_fragment>
				reflectedLight.indirectDiffuse *= diffuseColor.rgb;
				vec3 outgoingLight = reflectedLight.indirectDiffuse;
				#include <envmap_fragment>
				#include <opaque_fragment>

				float circ = length( vvUv - vec2( 0.5 ) ) * 1.5;
				gl_FragColor.a = smoothstep( 0.5, 0.48, circ );
				gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), smoothstep( 0.35, 0.37, circ ) );
				gl_FragColor.rgb = mix( vec3( 0.0 ), gl_FragColor.rgb, gl_FragColor.a );

				gl_FragColor.a += smoothstep( 0.75, 0.5, circ ) * 0.15;
				gl_FragColor.a = clamp( gl_FragColor.a, 0.0, 1.0 );

				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				#include <fog_fragment>
				#include <premultiplied_alpha_fragment>
				#include <dithering_fragment>
			}
		`;

	}

}

export function getSharedDotMaterial() {

	if ( !_sharedDotMaterial ) {
		_sharedDotMaterial = new DotMaterial( {
			color: 0xffffff,
			transparent: true,
			depthTest: false,
			//toneMaped:false,
		} );
	}
	return _sharedDotMaterial;

}
