import { Vector3, Matrix3 } from 'three';

import { NONE, GLOBAL_ROTOR, GLOBAL_HINGE, LOCAL_ROTOR, LOCAL_HINGE, J_BALL, J_GLOBAL, J_LOCAL, END, START } from '../constants.js';
import { Tools } from './Tools.js';
import { math } from '../math/Math.js';
import { BoneHelper } from '../helper/BoneHelper.js';

const _dir = new Vector3();
const _uv = new Vector3();
const _lookAt = new Vector3();

export class Structure3D {

    constructor( scene ) {

        this.isStructure3D = true;

        this.fixedBaseMode = true;

        this.chains = [];
        this.meshChains = [];
        this.targets = [];
        this.numChains = 0;

        this.scene = scene || null;

        this.tmpMtx = new Matrix3();

        this.isWithMesh = false;

    }

    update() {

        let chain, mesh, bone, target;
        let hostChainNumber, hostBone, constraintType;

        for ( let i = 0; i < this.numChains; i++ ) {

            chain = this.chains[ i ];
            target = this.targets[ i ];

            hostChainNumber = chain.getConnectedChainNumber();

            if ( hostChainNumber !== -1 ) {

                hostBone = this.chains[ hostChainNumber ].bones[ chain.getConnectedBoneNumber() ];

                chain.setBaseLocation( chain.getBoneConnectionPoint() === START ? hostBone.start : hostBone.end );

                constraintType = chain.getBaseboneConstraintType();

                switch ( constraintType ) {

                    case NONE:
                    case GLOBAL_ROTOR:
                    case GLOBAL_HINGE:
                        break;

                    case LOCAL_ROTOR:
                    case LOCAL_HINGE:

                        hostBone.getDirectionUV( _dir );
                        math.createRotationMatrix( _dir, this.tmpMtx );
                        //this.tmpMtx.createRotationMatrix( _dir );

                        _uv.copy( chain.getBaseboneConstraintUV() ).applyMatrix3( this.tmpMtx ).normalize();
                        chain.setBaseboneRelativeConstraintUV( _uv );

                        if ( constraintType === LOCAL_HINGE ) {
                            _uv.copy( chain.bones.at( 0 ).joint.getHingeReferenceAxis() ).applyMatrix3( this.tmpMtx ).normalize();
                            chain.setBaseboneRelativeReferenceConstraintUV( _uv );
                        }
                        break;

                }

            }

            if ( !chain.useEmbeddedTarget ) {
                if ( target ) chain.solveForTarget( target );
            } else {
                chain.solveForEmbeddedTarget();
            }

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
        this.targets.splice( id, 1 );
        this.numChains--;

    }

    setFixedBaseMode( value ) {

        this.fixedBaseMode = value;
        let i = this.numChains, host;
        while ( i-- ) {
            host = this.chains[ i ].getConnectedChainNumber();
            if ( host === -1 ) this.chains[ i ].setFixedBaseMode( this.fixedBaseMode );
        }

    }

    getNumChains() {

        return this.numChains;

    }

    getChain( id ) {

        return this.chains[ id ];

    }

    connectChain( Chain, chainNumber, boneNumber, point, target, meshBone, color ) {

        const c = chainNumber;
        const n = boneNumber;

        point = point || 'end';

        if ( c < 0 || c >= this.numChains ) { Tools.error( 'Chain does not exist!' ); return; }
        if ( n < 0 || n >= this.chains[ c ].numBones ) { Tools.error( 'Bone does not exist!' ); return; }

        const chain = Chain.clone();
        if ( color !== undefined ) chain.setColor( color );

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
        this.meshChains.push( [] );

        if ( !this._batchRenderer && this.scene ) {
            this._batchRenderer = new BoneHelper( {
                dotSize: 1,
                lineWidth: 0.75,
                is2D: false,
                taper: true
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
        this.isWithMesh = false;

    }

}