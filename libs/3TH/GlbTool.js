import {
	Float32BufferAttribute, Mesh, AnimationMixer, LoopRepeat, LoopOnce,
} from 'three';

import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';



export const GlbTool = {

    clipFrame: ( clip ) => {

        clip.fps = GlbTool.estimateClipFPS(clip);
        clip.frames = Math.round( clip.duration * clip.fps );
        if( clip.frames === 1 ) clip.userData.loop = false
        return clip.frames;

    },

    estimateClipFPS: ( clip ) => {

      if (!clip.tracks || clip.tracks.length === 0) return null;

      // Grab the timestamps (in seconds) of the first keyframe track
      const times = clip.tracks[0].times;
      
      if(times.length < 2) return null;

      // Calculate the time delta between the first two keyframes
      const delta = times[1] - times[0];
      
      return Math.round(1 / delta);

    },

    addAnimation:( gltf, model ) => {

        if ( gltf.animations ) {//&& gltf.animations.length > 0 ) {

            const mixer = new AnimationMixer(model);
            model.mixer = mixer;
            model.actions = new Map();
            //model.actions = {};

            model.addAction = ( clip ) => {

                GlbTool.clipFrame( clip )
                GlbTool.renameClip( clip );
                const action = model.mixer.clipAction( clip );
                action.blendMode = clip.blendMode;
                action.isLoop = clip.userData.loop !== undefined ? clip.userData.loop : true;
                model.actions.set( clip.name, action );

            }

            for ( const clip of gltf.animations ) {

                model.addAction( clip );

            }

            model.getList = () => {

                const list = [];

                model.actions.forEach( function ( action ) { list.push(action._clip.name); });

                return list;

            }

            model.play = ( name ) => {

                const action = model.actions.get(name);
                //const action = model.actions[name];
                if (action) {
                    action.paused = false;
                    action.time = 0;
                    action.setEffectiveWeight( 1 );
                    action.play();

                    return action
                }

            }

            model.pause = ( name, v = true ) => {
                
                const action = model.actions.get(name);
                //const action = model.actions[name];
                if (action) action.paused = v;

            }

            model.stopAll = () => {
                
                model.actions.forEach( function ( action ) { action.setEffectiveWeight( 0 ); });

            }

            model.timescale = ( v ) => {
                
                model.actions.forEach( function ( action ) { action.setEffectiveTimeScale( v ); });

            }

        }

    },

    cleanClip:( clip ) => {

        let n, name, type;

        let newTracks = []

        for( let i = 0; i<clip.tracks.length; i++ ){

            n = clip.tracks[i].name
            name = n.substring(0, n.lastIndexOf('.'))
            type = n.substring(n.lastIndexOf('.')+1)

            if( type==='position' && name === 'hip' ) newTracks.push( clip.tracks[i] );
            if( name !== 'ER' && name !== 'EL' ){
                if( type==='quaternion' ) newTracks.push( clip.tracks[i] );
            }

        }

        clip.tracks = newTracks;

    },

    renameClip:( clip ) => {

        for( let i = 0; i<clip.tracks.length; i++ ){

            let name = clip.tracks[i].name
            if(name === 'rShldr.position') clip.tracks[i].name = 'rArm.position'
            if(name === 'rShldr.quaternion') clip.tracks[i].name = 'rArm.quaternion'
            if(name === 'rShldr.scale') clip.tracks[i].name = 'rArm.scale'

            if(name === 'lShldr.position') clip.tracks[i].name = 'lArm.position'
            if(name === 'lShldr.quaternion') clip.tracks[i].name = 'lArm.quaternion'
            if(name === 'lShldr.scale') clip.tracks[i].name = 'lArm.scale'
        }

    },

    addShadow:( scene ) => {

        scene.traverse( ( child ) => {
            if ( child.isMesh ){
                if(child.name.search('__M__') === -1){
                    child.receiveShadow = true;
                    child.castShadow = true;
                }
            }
        })

    },

    renameBone:( scene ) => {

        scene.traverse( ( child ) => {
            if ( child.isBone ){
                if(child.name === 'rShldr') child.name = 'rArm'
                if(child.name === 'lShldr') child.name = 'lArm'
            }
        })

    },

    

	getMesh:( scene, multyMaterialGroup = false ) => {

        let meshs = {};

        if( multyMaterialGroup ){

            const oldGroup = {}
            const newMesh = {}

            scene.traverse( ( child ) => {
                if ( child.isGroup ){
                    let m = GlbTool.groupToMesh(child)
                    if(m){
                        m.applyMatrix4( child.matrix )
                        oldGroup[child.name] = child;
                        newMesh[child.name] = m
                    } 
                }
            })

            // remove old group and add remplace mesh
            let parent
            for(let k in oldGroup){

                //console.log( 'Group remplaced: ', k)
                parent = oldGroup[k].parent
                parent.remove(oldGroup[k])
                parent.add(newMesh[k])

            }

        }

        scene.traverse( ( child ) => {
            if ( child.isMesh ) meshs[ child.name ] = child;
        })

        return meshs;
    },

    /*keepMaterial: ( scene ) => {

        let Mats = {}, m 

        scene.traverse( ( child ) => {
            if ( child.isMesh ){ 
                m = child.material;
                if( !Mats[m.name] ){
                    Shader.add( m );
                    console.log(m.name)
                    Mats[m.name] = true;
                }
            }
        })

    },*/

    getGroup:( scene, autoMesh, autoMaterial ) => {

        const groups = {};
        scene.traverse( ( child ) => {
            if ( child.isGroup ){ 
            	groups[ child.name ] = autoMesh ? GlbTool.groupToMesh(child) : child;
            }
        })
        return groups;

    },

    // Material should be name like 
    // 0_concret
    // 10_silver ...

    getMaterial:( scene ) => {

    	const Mats = {};
        let names = [];
        let m, n;

        scene.traverse( ( child ) => {

            if ( child.isMesh ){ 

            	m = child.material;

            	if( names.indexOf(m.name) === -1 ){

                    names.push(m.name);
            		//Shader.add( m );
                    
            		Mats[m.name] = m;

                    //if( m.color ) m.color.convertSRGBToLinear();
                    //if( m.vertexColors ) m.vertexColors = false;
            		
            	}

            }
        })

        return Mats;

    },

    // convert multymaterial group to mesh

    groupToMesh: ( group ) => {

    	if( group.children[0].name !== (group.name + '_1') ) return false
    	if( !group.children[0].isMesh ) return false

    	let geometry = []
        let material = []
        let i = group.children.length;

        while(i--){

            material[i] = group.children[i].material;
			geometry[i] = group.children[i].geometry;
            geometry[i].group = i;

		}

		let mesh = new Mesh( new mergeGeometries( geometry, true ), material)
		mesh.name = group.name;
		return mesh;

    },

    symetric: ( g ) => {

		if( g.isMesh ) g = g.geometry;

        let uv = g.attributes.uv.array;
        let i = uv.length*0.5;

        while( i-- ){
        	if( uv[i*2] < 0 ) uv[i*2]*=-1;
        }
        g.attributes.uv.needsUpdate = true;

    },

    uv2: ( g ) => {

		if( g.isMesh ) g = g.geometry;
        g.setAttribute( 'uv2', g.attributes.uv );

    },

    /**
     * Déplie et ré-indexe les UV symétriques d'un modèle.
     * @param {THREE.Mesh} mesh - Le maillage 3D à modifier
     * @param {'left' | 'right'} sideToMirror - Le côté 3D dont les UV doivent être déplacées ('left' pour X < 0, 'right' pour X > 0)
     */

    unfoldSymmetricalUVs : (mesh, sideToMirror = 'left') => {

        let geom = mesh.geometry;

        // 1. Passage en non-indexé pour libérer les sommets de la couture centrale
        if (geom.index) {
            geom = geom.toNonIndexed();
        }

        const posAttr = geom.attributes.position;
        const uvAttr = geom.attributes.uv;

        // 2. Parcours des triangles et bascule du côté choisi
        for (let i = 0; i < posAttr.count; i += 3) {
            const centerX = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;

            // Vérifie si le triangle appartient au côté à retourner
            const shouldMirror = sideToMirror === 'left' ? centerX < 0 : centerX > 0;

            if (shouldMirror) {
            for (let j = 0; j < 3; j++) {
                    const u = uvAttr.getX(i + j);
                    const v = uvAttr.getY(i + j);

                    // Fonctionne dans les deux sens :
                    // [0 -> 0.5] devient [1.0 -> 0.5]
                    // [0.5 -> 1.0] devient [0.5 -> 0]
                    uvAttr.setXY(i + j, 1.0 - u, v);
                }
            }
        }

        // 3. Ré-indexation pour optimiser le maillage
        geom = mergeVertices(geom, 1e-4);

        // 4. Mise à jour du mesh
        mesh.geometry.dispose();
        mesh.geometry = geom;

    },


    autoMorph: ( morphGlb, modelGlb, normal = true, relative = true ) => {

        if(modelGlb.isGroup) modelGlb = GlbTool.getMesh(modelGlb);
        if(!modelGlb) modelGlb = GlbTool.getMesh(morphGlb);

    	let morph = {};
    	let tmpMesh = [];

        morphGlb.traverse( ( node ) => { 
            if ( node.isMesh && node.name.search('__M__') !== -1){ 
            	morph[ node.name ] = node.geometry;
            	tmpMesh.push(node);
            }
        })

        if( morph.length === 0 ) return;

		let oName, tName, target, id, g, gm, j, dp, dn, ar, m;
		
		for ( let name in morph ){

			oName = name.substring( 0, name.indexOf('__') )
            tName = name.substring( name.lastIndexOf('__') + 2 );

            target = modelGlb[ oName ];

			if( target ){

				g = target.geometry;
				gm = morph[name];

				g.morphTargetsRelative = relative;

				if( g.attributes.position.count === gm.attributes.position.count ){

					if( !g.morphAttributes.position ){
                        g.morphAttributes.position = [];
                        if( normal ) g.morphAttributes.normal = [];
                        target.morphTargetInfluences = [];
                        target.morphTargetDictionary = {};
                    }

                    id = g.morphAttributes.position.length;

                    // position
                    if( relative ){
                        j = gm.attributes.position.array.length;
                        ar = []; 
                        while(j--) ar[j] = gm.attributes.position.array[j] - g.attributes.position.array[j]
                        dp = new Float32BufferAttribute( ar, 3 );
                    } else {
                        dp = new Float32BufferAttribute( gm.attributes.position.array, 3 );
                    }

                    g.morphAttributes.position.push( dp );

                    // normal
                    if( normal ){
                        /*if( relative ){
                            j = gm.attributes.normal.length;
                            ar = [];
                            while(j--) ar[j] = gm.attributes.normal.array[j] - g.attributes.normal.array[j]
                            dn = new Float32BufferAttribute( ar, 3 );
                        } else {
                            dn = new Float32BufferAttribute( gm.attributes.normal.array, 3 );
                        }*/

                        dn = new Float32BufferAttribute( gm.attributes.normal.array, 3 );

                        g.morphAttributes.normal.push( dn );

                    }

                    target.morphTargetInfluences.push(0)
                    target.morphTargetDictionary[ tName ] = id;

                    /*if( !target.morph ) {
                        target.morph = function ( name, value ){
                            //console.log(this.morphTargetInfluences)
                            if(!this.morphTargetInfluences) return
                            if(this.morphTargetDictionary[name] === undefined ) return
                            this.morphTargetInfluences[ this.morphTargetDictionary[name] ] = value;
                        }

                        
                    }*/
                    //console.log( target.name + ' have morph call '+ tName )

				} else {
					console.warn( 'Morph '+ tName + ' target is no good on ' + target.name + ' ' + g.attributes.position.count +'/'+ gm.attributes.position.count )
				}

			}

		}

		morph = {}

		// claer garbege
		j = tmpMesh.length
		while(j--){
            m = tmpMesh[j]
			if( m.parent ) m.parent.remove( m );
			if( m.material ) m.material.dispose()
			if( m.geometry ) m.geometry.dispose()
		}

	},

    remove ( model, full = true ) {

        if (model.mixer) {
            model.mixer.stopAllAction();
            model.mixer.uncacheRoot(model);
            model.mixer = null;
        }

        if( full ){

            model.traverse((object) => {

                if (object.isSkinnedMesh && object.skeleton) {
                    object.skeleton.dispose();
                }

                if (object.geometry) {
                    object.geometry.dispose();
                }

                if (object.material) {

                    const materials = Array.isArray( object.material ) ? object.material : [object.material];

                    materials.forEach((material) => {
                        
                        for (const key in material) {
                            const value = material[key];
                            if (value && typeof value === 'object' && 'minFilter' in value) {
                                value.dispose();
                            }
                        }
                        material.dispose();
                    });
                }
            });

        }

        if ( model.parent ) {
            model.parent.remove(model);
        }

        return null;

    },


}
