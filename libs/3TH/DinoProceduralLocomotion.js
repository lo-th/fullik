import { Vector3, Raycaster, MathUtils, Matrix3, Quaternion, Group, LineSegments, EdgesGeometry, PlaneGeometry, LineBasicMaterial, BufferGeometry, Float32BufferAttribute } from 'three';

const _up = new Vector3( 0, 1, 0 );

export class DinoProceduralLocomotion {

	constructor( creatureIK, options = {} ) {

		this.ik = creatureIK;
		this.model = creatureIK.model;
		this.pelvis = creatureIK._resolveBone( 'Dino_Pelvis' );
		this.targets = creatureIK.targets;
		this.poles = creatureIK.poles || {};
		this.colliders = options.colliders || [];

		this.params = {
			enabled: true,
			moveForward: options.moveForward ?? true,
			moveSpeed: options.moveSpeed ?? 0.75,
			loopDistance: options.loopDistance ?? 3.5,
			turnSpeed: options.turnSpeed ?? 1.6,

			stepTriggerDist: options.stepTriggerDist ?? 0.42, // Distance avant de déclencher un pas réel
			stepDuration: options.stepDuration ?? 0.32,       // Durée d'un pas en l'air (secondes)
			stepHeight: options.stepHeight ?? 0.22,
			
			breathSpeed: options.breathSpeed ?? 2.0,
			breathAmp: options.breathAmp ?? 0.015,
			headLookAmp: options.headLookAmp ?? 0.22,

			pelvisBob: options.pelvisBob ?? 0.055,
			pelvisSway: options.pelvisSway ?? 0.14,
			pelvisRoll: options.pelvisRoll ?? 0.09,
			pelvisBackOffset: options.pelvisBackOffset ?? 0.2, 

			groundOffset: options.groundOffset ?? 0.03,
			stepPitch: options.stepPitch ?? 0.45,

			groundOffset: options.groundOffset ?? 0.02,
			stepPitch: options.stepPitch ?? 0.45,
			toeForwardOffset: options.toeForwardOffset ?? 0.22, // Distance talon -> centre des griffes (croix rouge)
			debugFeet: options.debugFeet ?? true,

			armSwingAmp: options.armSwingAmp ?? 0.09,     // Amplitude avant/arrière du balancement
			armSwayAmp: options.armSwayAmp ?? 0.025,      // Léger écartement latéral
			armBobAmp: options.armBobAmp ?? 0.03,         // Rebond vertical déphasé (inertie)
			armIdleSpeed: options.armIdleSpeed ?? 2.6,
		};

		this._time = 0;
		this._traveled = 0;
		this._heading = 1;
		this._currentYaw = 0;

		this._smoothHipsWorldOffsetY = 0;
		this._smoothSway = 0;
		this._smoothDip = 0;
		this._smoothRoll = 0;

		this._raycaster = new Raycaster();
		this._rayOrigin = new Vector3();
		this._down = new Vector3( 0, -1, 0 );
		this._tmpVec = new Vector3();
		this._rotatedOffset = new Vector3();

		/*this._restLeftFootQuat = new Quaternion();
		this._restRightFootQuat = new Quaternion();

		if ( this.ik.solvers.leftLeg?.endBones ) {
			this.ik.solvers.leftLeg.endBones.getWorldQuaternion( this._restLeftFootQuat );
		}
		if ( this.ik.solvers.rightLeg?.endBones ) {
			this.ik.solvers.rightLeg.endBones.getWorldQuaternion( this._restRightFootQuat );
		}*/

		this.model.updateWorldMatrix( true, true );

		const leftPalm = creatureIK.solvers.leftLeg?.endBones;
		const rightPalm = creatureIK.solvers.rightLeg?.endBones;

		this._restLeftFootQuat = leftPalm ? leftPalm.getWorldQuaternion( new Quaternion() ) : new Quaternion();
		this._restRightFootQuat = rightPalm ? rightPalm.getWorldQuaternion( new Quaternion() ) : new Quaternion();

		// Calcule automatiquement la position locale du centre des griffes par rapport à Dino_LLegPalm
		//this._leftToeLocal = this._computeToeLocalOffset( leftPalm, 'Dino_LLegDigit12', new Vector3( 0, 0, this.params.toeForwardOffset ) );
		//this._rightToeLocal = this._computeToeLocalOffset( rightPalm, 'Dino_RLegDigit12', new Vector3( 0, 0, this.params.toeForwardOffset ) );



		const pelvisWorld = new Vector3();
		const headWorld = new Vector3();
		this.pelvis.getWorldPosition( pelvisWorld );
		const headBone = creatureIK._resolveBone( 'Dino_Head' ) || this.pelvis;
		headBone.getWorldPosition( headWorld );

		this._baseForwardDir = headWorld.sub( pelvisWorld );
		this._baseForwardDir.y = 0;
		if ( this._baseForwardDir.lengthSq() < 1e-5 ) this._baseForwardDir.set( 0, 0, 1 );
		this._baseForwardDir.normalize();
		this._baseRightDir = new Vector3().crossVectors( this._baseForwardDir, this._down ).normalize();

		this._forwardDir = this._baseForwardDir.clone();
		this._rightDir = this._baseRightDir.clone();

		this._restModelPos = this.model.position.clone();
		this._restModelRot = this.model.rotation.clone();
		this._restPelvisLocal = this.pelvis.position.clone();
		this._restPelvisOffset = pelvisWorld.clone().sub( this._restModelPos );
		this._restPelvisRot = this.pelvis.rotation.clone();

		this._restLeftLeg = this._getOffset( this.targets.leftLeg );
		this._restRightLeg = this._getOffset( this.targets.rightLeg );
		this._restLeftArm = this._getOffset( this.targets.leftArm );
		this._restRightArm = this._getOffset( this.targets.rightArm );
		//this._restHead = this._getOffset( this.targets.neck );


		this._normalMatrix = new Matrix3();
		this._hitNormal = new Vector3();
		this._alignQuat = new Quaternion();
		this._baseFootQuat = new Quaternion();
		this._yawQuat = new Quaternion();

		this._pitchQuat = new Quaternion();

		this._headTarget = this.targets.neck || this.targets.head || null;
		this._restHead = this._getOffset( this._headTarget );

		//this._restLeftFootQuat = this.targets.leftLeg ? this.targets.leftLeg.quaternion.clone() : new Quaternion();
		//this._restRightFootQuat = this.targets.rightLeg ? this.targets.rightLeg.quaternion.clone() : new Quaternion();

		this._restPoles = {};
		for ( const key in this.poles ) {
			this._restPoles[ key ] = this._getOffset( this.poles[ key ] );
		}

		// Calcul automatique de la hauteur cheville -> bout des griffes
		const palmBone = creatureIK._resolveBone( 'Dino_LLegPalm' );
		const toeBone = creatureIK._resolveBone( 'Dino_LLegDigit13' ) || creatureIK._resolveBone( 'Dino_LLegDigit03' );
		if ( palmBone && toeBone && options.groundOffset === undefined ) {
			const palmWorld = new Vector3();
			const toeWorld = new Vector3();
			palmBone.getWorldPosition( palmWorld );
			toeBone.getWorldPosition( toeWorld );
			this.params.groundOffset = Math.max( 0.05, Math.abs( palmWorld.y - toeWorld.y ) + 0.02 );
		}

		// État d'ancrage monde réel de chaque pied (zéro patinage !)
		this._feet = {
			left: this._createFootState( this.targets.leftLeg, this._restLeftLeg, this._restLeftFootQuat ),
			right: this._createFootState( this.targets.rightLeg, this._restRightLeg, this._restRightFootQuat )
		};

		this._smoothHipsWorldOffsetY = 0;
		this._smoothSway = 0;

	}

	_createFootState( target, restOffset, restQuat = new Quaternion(), toeLocal = new Vector3() ) {

		const pos = target ? target.position.clone() : new Vector3();
		const normal = new Vector3( 0, 1, 0 );

		if ( target && restOffset ) {
			pos.y = this._getGroundY( pos.x, pos.z, this._restModelPos.y + restOffset.y, normal );
			target.position.copy( pos );
		}
		return {
			plantedPos: pos.clone(),
			startPos: pos.clone(),
			goalPos: pos.clone(),
			plantedNormal: normal.clone(),
			goalNormal: normal.clone(),
			restQuat: restQuat.clone(),
			smoothQuat: target ? target.quaternion.clone() : new Quaternion(),
			toeLocal: toeLocal.clone(),
			pitchAngle: 0,
			isStepping: false,
			stepProgress: 0,
			debugObj: this.params.debugFeet ? this._createFootDebugVisual( this.ik.scene ) : null
		};

	}
	
	_getOffset( obj ) {

		if ( !obj ) return null;
		return obj.position.clone().sub( this._restModelPos );

	}

	_applyYawToOffset( baseOffset, out ) {

		return out.copy( baseOffset ).applyAxisAngle( _up, this._currentYaw );

	}

	_getGroundY( x, z, fallbackY, outNormal = null ) {

		if ( outNormal ) outNormal.set( 0, 1, 0 );
		if ( this.colliders.length === 0 ) return fallbackY;

		this._rayOrigin.set( x, fallbackY + 2.0, z );
		this._raycaster.set( this._rayOrigin, this._down );
		this._raycaster.far = 4.5;

		const hits = this._raycaster.intersectObjects( this.colliders, true );
		if ( hits.length > 0 ) {
			const hit = hits[ 0 ];
			if ( outNormal && hit.face ) {
				this._normalMatrix.getNormalMatrix( hit.object.matrixWorld );
				outNormal.copy( hit.face.normal ).applyMatrix3( this._normalMatrix ).normalize();
			}
			return hit.point.y + this.params.groundOffset;
		}
		return fallbackY;

	}

	update( dt = 0.016 ) {

		if ( !this.params.enabled ) return;

		this._time += dt;
		const p = this.params;
		const breath = Math.sin( this._time * p.breathSpeed ) * p.breathAmp;

		// Mise à jour continue des poles (genoux, coudes, cou/tête) avec rotation + hauteur du corps
		for ( const key in this.poles ) {
			if ( !this._restPoles[ key ] ) continue;

			if ( key === 'neck' || key === 'head' ) {
				// Place le pole au-dessus et légèrement en avant du cou pour éviter que la tête ne se renverse
				const headTarget = this.targets.neck || this.targets.head;
				if ( headTarget ) {
					this.poles[ key ].position.copy( headTarget.position )
						.addScaledVector( _up, 0.45 )
						.addScaledVector( this._forwardDir, -0.15 );
				}
			} else {
				this._applyYawToOffset( this._restPoles[ key ], this._rotatedOffset );
				this.poles[ key ].position.copy( this.model.position ).add( this._rotatedOffset );
				this.poles[ key ].position.y += this._smoothHipsWorldOffsetY + breath;
			}
		}

		

		// 0. Avancement & rotation du corps
		let velocity = 0;

		if ( p.moveForward ) {
			const targetYaw = this._heading === 1 ? 0 : Math.PI;
			const turnAlpha = 1 - Math.exp( -p.turnSpeed * dt );
			this._currentYaw = MathUtils.lerp( this._currentYaw, targetYaw, turnAlpha );

			const turnSlowdown = Math.max( 0.2, Math.abs( Math.cos( this._currentYaw ) ) );
			velocity = p.moveSpeed * this._heading * turnSlowdown;
			this._traveled += velocity * dt;

			if ( this._traveled >= p.loopDistance ) {
				this._traveled = p.loopDistance;
				this._heading = -1;
			} else if ( this._traveled <= -p.loopDistance ) {
				this._traveled = -p.loopDistance;
				this._heading = 1;
			}

			this._forwardDir.copy( this._baseForwardDir ).applyAxisAngle( _up, this._currentYaw );
			this._rightDir.copy( this._baseRightDir ).applyAxisAngle( _up, this._currentYaw );

			this.model.position.copy( this._restModelPos ).addScaledVector( this._baseForwardDir, this._traveled );
			this.model.rotation.y = this._restModelRot.y + this._currentYaw;
			this.model.updateMatrixWorld( true );

			/*for ( const key in this.poles ) {
				if ( this._restPoles[ key ] ) {
					this._applyYawToOffset( this._restPoles[ key ], this._rotatedOffset );
					this.poles[ key ].position.copy( this.model.position ).add( this._rotatedOffset );
				}
			}*/

			/*for ( const key in this.poles ) {
				if ( this._restPoles[ key ] ) {
					this._applyYawToOffset( this._restPoles[ key ], this._rotatedOffset );
					this.poles[ key ].position.copy( this.model.position ).add( this._rotatedOffset );
					if ( key === 'leftArm' || key === 'rightArm' ) {
						this.poles[ key ].position.y += this._smoothHipsWorldOffsetY + breath;
					}
				}
			}*/
		}

		// 1. Mise à jour des pas ancrés au sol (jamais les deux pieds en l'air en même temps !)
		const leftDeltaY = this._stepFoot( this._feet.left, this._feet.right, this.targets.leftLeg, this._restLeftLeg, Math.abs( velocity ), dt );
		const rightDeltaY = this._stepFoot( this._feet.right, this._feet.left, this.targets.rightLeg, this._restRightLeg, Math.abs( velocity ), dt );

		// 2. Transfert de poids du bassin fluide (100% dépendant de dt, zéro à-coup)
		if ( this.pelvis ) {

			const safeDt = Math.min( dt, 0.033 );
			const hipsAlpha = 1 - Math.exp( -8 * safeDt );
			const swayAlpha = 1 - Math.exp( -6 * safeDt );

			const targetTerrainOffset = Math.min( leftDeltaY, rightDeltaY );
			this._smoothHipsWorldOffsetY = MathUtils.lerp( this._smoothHipsWorldOffsetY, targetTerrainOffset, hipsAlpha );

			let targetSway = 0;
			let targetDip = 0;
			if ( this._feet.left.isStepping ) {
				targetSway = p.pelvisSway;
				targetDip = -Math.sin( this._feet.left.stepProgress * Math.PI ) * p.pelvisBob;
			} else if ( this._feet.right.isStepping ) {
				targetSway = -p.pelvisSway;
				targetDip = -Math.sin( this._feet.right.stepProgress * Math.PI ) * p.pelvisBob;
			}

			this._smoothSway = MathUtils.lerp( this._smoothSway, targetSway, swayAlpha );
			this._smoothDip = MathUtils.lerp( this._smoothDip, targetDip, hipsAlpha );

			const targetRoll = ( this._smoothSway / ( p.pelvisSway || 1 ) ) * p.pelvisRoll;
			this._smoothRoll = MathUtils.lerp( this._smoothRoll, targetRoll, swayAlpha );

			this._applyYawToOffset( this._restPelvisOffset, this._rotatedOffset );
			this._tmpVec.copy( this.model.position )
				.add( this._rotatedOffset )
				.addScaledVector( this._forwardDir, -p.pelvisBackOffset )
				.addScaledVector( this._rightDir, this._smoothSway );
			this._tmpVec.y += this._smoothDip + breath + this._smoothHipsWorldOffsetY;

			if ( this.pelvis.parent ) {
				this.pelvis.parent.updateWorldMatrix( true, false );
				this.pelvis.parent.worldToLocal( this._tmpVec );
				this.pelvis.position.copy( this._tmpVec );
			} else {
				this.pelvis.position.copy( this._tmpVec );
			}

			this.pelvis.rotation.set(
				this._restPelvisRot.x + this._smoothDip * 0.8 + breath * 0.5,
				this._restPelvisRot.y + this._smoothSway * 0.9,
				this._restPelvisRot.z + this._smoothRoll
			);
			this.pelvis.updateMatrixWorld( true );

		}

		// 3. Onde le long de la colonne dorsale
		if ( !this._spineBones ) {
			this._spineBones = [ 'Dino_Spine1', 'Dino_Spine2', 'Dino_Spine3', 'Dino_Ribcage' ]
				.map( ( name ) => {
					const b = this.ik._resolveBone( name );
					return b ? { bone: b, restRot: b.rotation.clone() } : null;
				} )
				.filter( Boolean );
		}

		const swayRatio = this._smoothSway / ( p.pelvisSway || 1 );
		for ( let i = 0; i < this._spineBones.length; i ++ ) {
			const item = this._spineBones[ i ];
			const spineBreath = Math.cos( this._time * p.breathSpeed - i * 0.3 ) * 0.012;
			item.bone.rotation.set(
				item.restRot.x + spineBreath,
				item.restRot.y - swayRatio * 0.04 * ( 1 + i * 0.15 ),
				item.restRot.z - swayRatio * 0.025
			);
		}

		// 4. Bras avant (balancement opposé aux pattes + inertie verticale) et tête

		if ( this._headTarget && this._restHead ) {
			const lookSide = Math.sin( this._time * 0.9 ) * p.headLookAmp - this._smoothSway * 0.8;
			const lookUp = Math.sin( this._time * 1.4 ) * 0.08 + breath * 1.8 + this._smoothHipsWorldOffsetY;
			this._applyYawToOffset( this._restHead, this._rotatedOffset );
			this._headTarget.position.copy( this.model.position ).add( this._rotatedOffset ).addScaledVector( this._rightDir, lookSide );
			this._headTarget.position.y += lookUp;
		}


		const armIdleWave = Math.sin( this._time * p.armIdleSpeed );
		const armIdleCounter = Math.cos( this._time * p.armIdleSpeed * 0.85 );
		const armBaseY = breath * 1.6 + this._smoothHipsWorldOffsetY + this._smoothDip * 0.7;

		if ( this.targets.leftArm && this._restLeftArm ) {
			const leftSwing = -swayRatio * p.armSwingAmp + armIdleWave * 0.015;
			const leftOut = p.armSwayAmp * ( 0.5 - swayRatio * 0.5 ) + armIdleCounter * 0.008;
			const leftLift = armBaseY + Math.max( 0, -swayRatio ) * p.armBobAmp + armIdleCounter * 0.01;

			this._applyYawToOffset( this._restLeftArm, this._rotatedOffset );
			this.targets.leftArm.position.copy( this.model.position )
				.add( this._rotatedOffset )
				.addScaledVector( this._forwardDir, leftSwing )
				.addScaledVector( this._rightDir, -leftOut );
			this.targets.leftArm.position.y += leftLift;
		}

		if ( this.targets.rightArm && this._restRightArm ) {
			const rightSwing = swayRatio * p.armSwingAmp - armIdleWave * 0.015;
			const rightOut = p.armSwayAmp * ( 0.5 + swayRatio * 0.5 ) - armIdleCounter * 0.008;
			const rightLift = armBaseY + Math.max( 0, swayRatio ) * p.armBobAmp - armIdleCounter * 0.01;

			this._applyYawToOffset( this._restRightArm, this._rotatedOffset );
			this.targets.rightArm.position.copy( this.model.position )
				.add( this._rotatedOffset )
				.addScaledVector( this._forwardDir, rightSwing )
				.addScaledVector( this._rightDir, rightOut );
			this.targets.rightArm.position.y += rightLift;
		}

	}


	applyFootSlopeAlignment() {

		this._alignSingleFoot( this.ik.solvers.leftLeg, this._feet.left );
		this._alignSingleFoot( this.ik.solvers.rightLeg, this._feet.right );

	}

	_alignSingleFoot( solver, foot ) {

		if ( !solver || !solver.endBones || !foot ) return;

		const footBone = solver.endBones;

		// 1. Orientation monde du pied : cap + pose de repos + pente + déroulé du pas
		this._yawQuat.setFromAxisAngle( _up, this._currentYaw );
		this._alignQuat.setFromUnitVectors( _up, foot.plantedNormal );
		this._pitchQuat.setFromAxisAngle( this._rightDir, foot.pitchAngle );

		// Rotation pure de la semelle (sans restQuat de l'os, pour orienter le carré debug)
		const soleQuat = this._tmpSoleQuat || ( this._tmpSoleQuat = new Quaternion() );
		soleQuat.copy( this._pitchQuat ).multiply( this._alignQuat ).multiply( this._yawQuat );

		// Orientation complète de l'os du pied
		this._baseFootQuat.copy( soleQuat ).multiply( foot.restQuat );

		// 2. Applique la rotation sur l'os du pied
		if ( footBone.parent ) {
			footBone.parent.updateWorldMatrix( true, false );
			footBone.parent.getWorldQuaternion( this._yawQuat ).invert();
			this._baseFootQuat.premultiply( this._yawQuat );
		}
		footBone.quaternion.copy( this._baseFootQuat ).normalize();
		footBone.updateMatrixWorld( true );

		// 3. Place le carré + croix uniquement via toeForwardOffset (avant) et groundOffset (sol)
		if ( foot.debugObj && solver.target ) {
			foot.debugObj.visible = this.params.debugFeet;

			// Part de la position de la cible du pied, avance de toeForwardOffset et descend au niveau du sol
			solver.target.getWorldPosition( this._tmpVec );
			this._tmpVec.addScaledVector( this._forwardDir, this.params.toeForwardOffset );
			this._tmpVec.y -= this.params.groundOffset;

			foot.debugObj.position.copy( this._tmpVec );
			foot.debugObj.quaternion.copy( soleQuat );
		}

	}

	_stepFoot( foot, otherFoot, target, restOffset, speed, dt ) {

		if ( !target || !restOffset ) return 0;

		// Position idéale du pied sous la hanche + anticipation de vitesse
		this._applyYawToOffset( restOffset, this._rotatedOffset );
		const idealPos = this._tmpVec.copy( this.model.position )
			.add( this._rotatedOffset )
			.addScaledVector( this._forwardDir, speed * this.params.stepDuration * 0.65 );

		const baseY = this._restModelPos.y + restOffset.y;
		//idealPos.y = this._getGroundY( idealPos.x, idealPos.z, baseY, this._hitNormal );

		/*const probeX = idealPos.x + this._forwardDir.x * this.params.toeForwardOffset;
		const probeZ = idealPos.z + this._forwardDir.z * this.params.toeForwardOffset;
		idealPos.y = this._getGroundY( probeX, probeZ, baseY, this._hitNormal );*/

		const probeX = idealPos.x + this._forwardDir.x * this.params.toeForwardOffset;
		const probeZ = idealPos.z + this._forwardDir.z * this.params.toeForwardOffset;
		idealPos.y = this._getGroundY( probeX, probeZ, baseY, this._hitNormal );

		const distXZ = Math.hypot( idealPos.x - foot.plantedPos.x, idealPos.z - foot.plantedPos.z );
		if ( !foot.isStepping && !otherFoot.isStepping && distXZ > this.params.stepTriggerDist ) {
			foot.isStepping = true;
			foot.stepProgress = 0;
			foot.startPos.copy( foot.plantedPos );
			foot.goalPos.copy( idealPos );
			foot.goalNormal.copy( this._hitNormal );
		}

		if ( foot.isStepping ) {
			foot.stepProgress += dt / this.params.stepDuration;
			foot.goalPos.copy( idealPos );
			foot.goalNormal.copy( this._hitNormal );

			if ( foot.stepProgress >= 1 ) {
				foot.stepProgress = 1;
				foot.isStepping = false;
				foot.plantedPos.copy( foot.goalPos );
				foot.plantedNormal.copy( foot.goalNormal );
				target.position.copy( foot.plantedPos );
			} else {
				const t = foot.stepProgress;
				const smoothT = t * t * ( 3 - 2 * t );
				target.position.lerpVectors( foot.startPos, foot.goalPos, smoothT );
				target.position.y += Math.sin( t * Math.PI ) * this.params.stepHeight;
				foot.plantedNormal.lerp( foot.goalNormal, smoothT ).normalize();
			}
		} else {
			target.position.copy( foot.plantedPos );
		}

		// Orientation complète : rotation de cap (Yaw) + alignement à la pente du terrain
		this._yawQuat.setFromAxisAngle( _up, this._currentYaw );
		this._baseFootQuat.copy( this._yawQuat ).multiply( foot.restQuat );
		this._alignQuat.setFromUnitVectors( _up, foot.plantedNormal );
		this._baseFootQuat.premultiply( this._alignQuat );

		const rotAlpha = 1 - Math.exp( -14 * Math.min( dt, 0.033 ) );
		foot.smoothQuat.slerp( this._baseFootQuat, rotAlpha );
		target.quaternion.copy( foot.smoothQuat );

		// Courbe asymétrique : décollement rapide du talon (pic à t = 0.35), puis retour doux à plat avant l'impact
		let targetPitch = 0;
		if ( foot.isStepping ) {
			const t = foot.stepProgress;
			const wave = t < 0.35
				? Math.sin( ( t / 0.35 ) * Math.PI * 0.5 )
				: Math.cos( ( ( t - 0.35 ) / 0.65 ) * Math.PI * 0.5 );
			targetPitch = wave * this.params.stepPitch;
		}
		foot.pitchAngle = MathUtils.lerp( foot.pitchAngle, targetPitch, 1 - Math.exp( -18 * Math.min( dt, 0.033 ) ) );

		return foot.plantedPos.y - baseY;

		/*const baseY = this._restModelPos.y + restOffset.y;
		idealPos.y = this._getGroundY( idealPos.x, idealPos.z, baseY );

		// Déclenche un pas si l'autre pied est posé et que le pied actuel est trop loin (en distance ou en angle lors du demi-tour)
		const distXZ = Math.hypot( idealPos.x - foot.plantedPos.x, idealPos.z - foot.plantedPos.z );
		if ( !foot.isStepping && !otherFoot.isStepping && distXZ > this.params.stepTriggerDist ) {
			foot.isStepping = true;
			foot.stepProgress = 0;
			foot.startPos.copy( foot.plantedPos );
			foot.goalPos.copy( idealPos );
		}

		if ( foot.isStepping ) {
			foot.stepProgress += dt / this.params.stepDuration;
			// Met à jour la cible d'atterrissage pendant le mouvement
			foot.goalPos.copy( idealPos );

			if ( foot.stepProgress >= 1 ) {
				foot.stepProgress = 1;
				foot.isStepping = false;
				foot.plantedPos.copy( foot.goalPos );
				target.position.copy( foot.plantedPos );
			} else {
				// Interpolation fluide (smoothstep) + arc parabolique vertical
				const t = foot.stepProgress;
				const smoothT = t * t * ( 3 - 2 * t );
				target.position.lerpVectors( foot.startPos, foot.goalPos, smoothT );
				target.position.y += Math.sin( t * Math.PI ) * this.params.stepHeight;
			}
		} else {
			// VERROUILLAGE AU SOL : 0 glissement tant que le pied porte le poids !
			target.position.copy( foot.plantedPos );
		}

		return foot.plantedPos.y - baseY;*/

	}

	/*_computeToeLocalOffset( palmBone, middleToeName, fallbackLocal ) {

		const toeBone = this.ik._resolveBone( middleToeName );
		if ( palmBone && toeBone ) {
			const toeWorld = new Vector3();
			toeBone.getWorldPosition( toeWorld );
			palmBone.worldToLocal( toeWorld );
			return toeWorld;
		}
		return fallbackLocal;

	}*/

	_createFootDebugVisual( scene, size = 0.28, color = 0xff2244 ) {

		const group = new Group();

		// 1. Carré plat (plan XZ)
		const plane = new PlaneGeometry( size, size );
		plane.rotateX( -Math.PI * 0.5 );
		const square = new LineSegments(
			new EdgesGeometry( plane ),
			new LineBasicMaterial( { color, depthTest: false, transparent: true, opacity: 0.9 } )
		);
		plane.dispose();

		// 2. Croix centrale (point de contact avant-pied)
		const c = size * 0.22;
		const crossGeo = new BufferGeometry();
		crossGeo.setAttribute( 'position', new Float32BufferAttribute( [
			-c, 0, -c,  c, 0,  c,
			-c, 0,  c,  c, 0, -c
		], 3 ) );
		const cross = new LineSegments(
			crossGeo,
			new LineBasicMaterial( { color: 0xffaa00, depthTest: false } )
		);

		square.renderOrder = 999;
		cross.renderOrder = 999;
		group.add( square, cross );
		if ( scene ) scene.add( group );
		return group;

	}

	dispose() {

		this.reset();

		const cleanHelper = ( group ) => {
			if ( !group ) return;
			group.traverse( ( child ) => {
				if ( child.geometry ) child.geometry.dispose();
				if ( child.material ) child.material.dispose();
			} );
			if ( group.parent ) group.parent.remove( group );
		};

		if ( this._feet ) {
			cleanHelper( this._feet.left?.debugObj );
			cleanHelper( this._feet.right?.debugObj );
			if ( this._feet.left ) this._feet.left.debugObj = null;
			if ( this._feet.right ) this._feet.right.debugObj = null;
		}

		this.colliders = [];
		this._spineBones = null;

	}

	reset() {

		this._time = 0;
		this._traveled = 0;
		this._heading = 1;
		this._currentYaw = 0;
		this._smoothHipsWorldOffsetY = 0;
		this._smoothSway = 0;

		this._forwardDir.copy( this._baseForwardDir );
		this._rightDir.copy( this._baseRightDir );

		this.model.position.copy( this._restModelPos );
		this.model.rotation.copy( this._restModelRot );
		this.model.updateMatrixWorld( true );

		this.pelvis.position.copy( this._restPelvisLocal );
		this.pelvis.rotation.copy( this._restPelvisRot );

		for ( const key in this.poles ) {
			if ( this._restPoles[ key ] ) {
				this.poles[ key ].position.copy( this._restModelPos ).add( this._restPoles[ key ] );
			}
		}

		if ( this._headTarget && this._restHead ) {
			this._headTarget.position.copy( this._restModelPos ).add( this._restHead );
		}

		if ( this.targets.leftLeg && this._restLeftLeg ) {
			this.targets.leftLeg.position.copy( this._restModelPos ).add( this._restLeftLeg );
			this._feet.left = this._createFootState( this.targets.leftLeg, this._restLeftLeg, this._restLeftFootQuat );
		}
		if ( this.targets.rightLeg && this._restRightLeg ) {
			this.targets.rightLeg.position.copy( this._restModelPos ).add( this._restRightLeg );
			this._feet.right = this._createFootState( this.targets.rightLeg, this._restRightLeg, this._restRightFootQuat );
		}
		if ( this.targets.leftArm && this._restLeftArm ) this.targets.leftArm.position.copy( this._restModelPos ).add( this._restLeftArm );
		if ( this.targets.rightArm && this._restRightArm ) this.targets.rightArm.position.copy( this._restModelPos ).add( this._restRightArm );
		if ( this.targets.neck && this._restHead ) this.targets.neck.position.copy( this._restModelPos ).add( this._restHead );

		this.ik.reset();

	}

}
