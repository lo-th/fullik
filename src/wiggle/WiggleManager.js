import { WiggleBone } from './WiggleBone.js';
import { SpringTarget } from './SpringTarget.js';
import { WiggleChain } from './WiggleChain.js';

export class WiggleManager {

    constructor( skeleton, chains, targets ) {

        this.skeleton = skeleton;
        this.chains = chains;
        this.targets = targets;

        this.wiggleBones = [];
        this.springTargets = [];
        this.wiggleChains = [];

        this.items = {}

    }

    addWiggleChain( rootBoneOrName, options = {}, name = null ) {

        const rootBone = typeof rootBoneOrName === 'string'
            ? this.skeleton.getBoneByName( rootBoneOrName )
            : rootBoneOrName;

        if ( !rootBone ) return null;

        const key = name || options.name || rootBone.name;
        const resolvedOptions = Array.isArray( options.bones )
            ? { ...options, bones: options.bones.map( ( b ) => typeof b === 'string' ? this.skeleton.getBoneByName( b ) : b ).filter( Boolean ) }
            : { ...options };

        const chain = new WiggleChain( rootBone, resolvedOptions );
        this.wiggleChains.push( chain );
        this.items[ key ] = { type: 'chain', instance: chain, params: chain.options };

        //console.log(key)
        return chain;

        // Si options.bones contient des noms d'os, on les résout en THREE.Bone
        /*if ( Array.isArray( options.bones ) ) {
            options = {
                ...options,
                bones: options.bones
                    .map( ( b ) => typeof b === 'string' ? this.skeleton.getBoneByName( b ) : b )
                    .filter( Boolean )
            };
        }

        const chain = new WiggleChain( rootBone, options );
        this.wiggleChains.push( chain );
        return chain;*/

    }

    addWiggle( boneOrName, options = {}, name = null ) {

        const bone = typeof boneOrName === 'string'
            ? this.skeleton.getBoneByName( boneOrName )
            : boneOrName;

        if ( !bone ) return null;

        const key = name || options.name || bone.name;
        const wb = new WiggleBone( bone, options );
        this.wiggleBones.push( wb );
        this.items[ key ] = { type: 'bone', instance: wb, params: wb.options };
        return wb;

    }

    addSpringTarget( chainIndex, targetSource, options = {} ) {

        const chain = this.chains[ chainIndex ];
        if ( !chain ) return null;

        const springTarget = new SpringTarget( chain, targetSource, options );
        this.targets[ chainIndex ] = springTarget.position;
        this.springTargets.push( springTarget );
        return springTarget;

    }

    addSpringSolver( ikSolver, targetSource = null, options = {}, name = null ) {

        if ( !ikSolver || !ikSolver.chain ) return null;

        const key = name || options.name || `${ikSolver.endBones?.name || 'solver'}_spring`;
        const source = targetSource || ikSolver.target;
        const springTarget = new SpringTarget( ikSolver.chain, source, options );
        ikSolver.target = springTarget.position;
        this.springTargets.push( springTarget );
        this.items[ key ] = { type: 'spring', instance: springTarget, params: springTarget.options };
        return springTarget;

    }

    /*addSpringSolver( ikSolver, targetSource, options = {} ) {
        const springTarget = new SpringTarget( ikSolver.chain, targetSource || ikSolver.target, options );
        ikSolver.target = springTarget.position;
        this.springTargets.push( springTarget );
        return springTarget;
    }*/

    updateTargets( dt ) {

        for ( let i = 0; i < this.springTargets.length; i ++ ) {
            this.springTargets[ i ].update( dt );
        }

    }

    updateBones( dt ) {

        for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
            this.wiggleBones[ i ].update( dt );
        }

        for ( let i = 0; i < this.wiggleChains.length; i ++ ) {
            this.wiggleChains[ i ].update( dt );
        }

    }

    reset() {

        for ( let i = 0; i < this.springTargets.length; i ++ ) {
            this.springTargets[ i ].syncImmediate();
        }

        for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
            this.wiggleBones[ i ].reset();
        }

    }

    setParams( name, params ) {

        const entry = this.items[ name ];
        if ( !entry ) return;
        Object.assign( entry.params, params );
        if ( entry.instance.setParams ) entry.instance.setParams( params );

    }

    exportConfig() {

        const out = {};
        for ( const key in this.items ) {
            out[ key ] = { ...this.items[ key ].params };
        }
        return out; // Prêt pour JSON.stringify( dinoIK.wiggle.exportConfig(), null, 2 )

    }

    importConfig( config ) {

        for ( const key in config ) {
            this.setParams( key, config[ key ] );
        }

    }

    dispose() {

        this.wiggleBones.length = 0;
        this.springTargets.length = 0;

    }

}
