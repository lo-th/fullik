import { Vector2 } from 'three';

import { UP, GLOBAL_ABSOLUTE, LOCAL_RELATIVE, LOCAL_ABSOLUTE, END, START } from '../constants.js';
import { math } from '../math/Math.js';
import { Tools } from './Tools.js';
import { BoneHelper } from '../helper/BoneHelper.js';

const _hostBoneUV = new Vector2();
const _relativeUV = new Vector2();

export class Structure2D {

    constructor( scene ) {

        this.isStructure2D = true;

        this.fixedBaseMode = true;

        this.chains = [];
        this.meshChains = [];
        this.angleChains = [];
        this.targets = [];
        this.numChains = 0;

        this.scene = scene || null;

        this.isWithMesh = false;

    }

    update() {

        let chain, bone, target;
        let hostChainNumber, hostBone, constraintType;
        let a, angle;

        for ( let i = 0; i < this.numChains; i++ ) {

            chain = this.chains[ i ];
            target = this.targets[ i ] || null;
            hostChainNumber = chain.getConnectedChainNumber();
            constraintType = chain.getBaseboneConstraintType();

            if ( hostChainNumber !== -1 && constraintType !== GLOBAL_ABSOLUTE ) {

                hostBone = this.chains[ hostChainNumber ].bones[ chain.getConnectedBoneNumber() ];

                chain.setBaseLocation( chain.getBoneConnectionPoint() === START ? hostBone.start : hostBone.end );

                hostBone.getDirectionUV( _hostBoneUV );

                if ( constraintType === LOCAL_RELATIVE ) {

                    chain.setBaseboneConstraintUV( _hostBoneUV );

                } else if ( constraintType === LOCAL_ABSOLUTE ) {

                    angle = math.getSignedAngle2D( UP, _hostBoneUV );
                    math.rotate2D( _relativeUV.copy( chain.getBaseboneConstraintUV() ), angle );
                    chain.setBaseboneRelativeConstraintUV( _relativeUV );

                }

            }

            if ( !chain.useEmbeddedTarget ) {
                if ( target ) chain.solveForTarget( target );
            } else {
                chain.solveForEmbeddedTarget();
            }

            // Mise à jour des angles en degrés (angleChains) sans dépendre de meshChains
            if ( this.isWithMesh && this.angleChains[ i ] ) {

                angle = this.angleChains[ i ];

                for ( let j = 0; j < chain.numBones; j++ ) {

                    bone = chain.bones[ j ];
                    a = math.unwrapRad( -Math.atan2( bone.end.x - bone.start.x, bone.end.y - bone.start.y ) );
                    angle[ j ] = a * math.toDeg;

                }

            }

        }

    }

    setFixedBaseMode( value ) {

        this.fixedBaseMode = value;
        let i = this.numChains, host;
        while ( i-- ) {
            host = this.chains[ i ].getConnectedChainNumber();
            if ( host === -1 ) this.chains[ i ].setFixedBaseMode( this.fixedBaseMode );
        }

    }

    clear() {

        this.clearAllBoneMesh();

        let i = this.numChains;
        while ( i-- ) {
            this.remove( i );
        }

        this.chains = [];
        this.meshChains = [];
        this.angleChains = [];
        this.targets = [];

    }

    add( chain, target, meshBone ) {

        this.chains.push( chain );
        this.targets.push( target || null );
        this.numChains++;

        if ( meshBone ) this.addChainMeshs( chain );

    }

    remove( id ) {

        if ( id < 0 || id >= this.numChains ) return;

        this.chains[ id ].clear();
        this.chains.splice( id, 1 );
        if ( this.meshChains[ id ] ) this.meshChains.splice( id, 1 );
        if ( this.angleChains[ id ] ) this.angleChains.splice( id, 1 );
        this.targets.splice( id, 1 );
        this.numChains--;

    }

    getNumChains() {

        return this.numChains;

    }

    getChain( id ) {

        return this.chains[ id ];

    }

    connectChain( Chain, chainNumber, boneNumber, point, target, meshBone ) {

        const c = chainNumber;
        const n = boneNumber;

        point = point || 'end';

        if ( c < 0 || c >= this.numChains ) { Tools.error( 'Chain does not exist!' ); return; }
        if ( n < 0 || n >= this.chains[ c ].numBones ) { Tools.error( 'Bone does not exist!' ); return; }

        const chain = Chain.clone();

        chain.setBoneConnectionPoint( point === 'end' ? END : START );
        chain.setConnectedChainNumber( c );
        chain.setConnectedBoneNumber( n );

        const position = point === 'end' ? this.chains[ c ].bones[ n ].end : this.chains[ c ].bones[ n ].start;

        chain.setBaseLocation( position );
        chain.setFixedBaseMode( true );

        for ( let i = 0; i < chain.numBones; i++ ) {
            chain.bones[ i ].start.add( position );
            chain.bones[ i ].end.add( position );
        }

        this.add( chain, target, meshBone );

    }

    // 3D THREE

    addChainMeshs( chain ) {

        this.isWithMesh = true;

        // Conserve angleChains pour la rétrocompatibilité API
        this.meshChains.push( [] );
        this.angleChains.push( new Array( chain.bones.length ).fill( 0 ) );

        if ( !this._batchRenderer && this.scene ) {
            this._batchRenderer = new BoneHelper( {
                dotSize: 1,//3.2,
                lineWidth: 0.4,//1.4,
                is2D: true,
                taper: false
            } );
            this.scene.add( this._batchRenderer );
        }

        this._rebuildBatch();

    }

    _rebuildBatch() {

        if ( !this._batchRenderer ) return;
        const allBones = [];
        for ( let i = 0; i < this.chains.length; i ++ ) {
            const c = this.chains[ i ];
            for ( let j = 0; j < c.numBones; j ++ ) {
                allBones.push( { bone: c.bones[ j ], color: c.bones[ j ].color } );
            }
        }
        this._batchRenderer.setBones( allBones );

    }

    clearAllBoneMesh() {

        if ( this._batchRenderer ) {
            this._batchRenderer.dispose();
            if ( this._batchRenderer.parent ) this._batchRenderer.parent.remove( this._batchRenderer );
            this._batchRenderer = null;
        }
        this.meshChains = [];
        this.angleChains = [];
        this.isWithMesh = false;

    }

}