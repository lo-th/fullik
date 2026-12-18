import * as THREE from 'three';

export class CustomSkeletonHelper extends THREE.Group {
    /**
     * @param {THREE.Object3D} rootObject - Le modèle 3D ou squelette
     * @param {number} [axisSize=0.14] - Taille standard des repères X/Y/Z sur le corps
     * @param {number} [leafScale=0.025] - Taille réduite pour les os terminaux (bout des doigts...)
     */
    constructor(rootObject, axisSize = 0.14, leafScale = 0.025) {

        super();

        this.root = rootObject;
        this.axisSize = axisSize;
        this.leafScale = leafScale;
        this.bones = [];

        rootObject.traverse((child) => {
            if (child.isBone) this.bones.push(child);
        });

        // 1. MESH INSTANCIÉ POUR LES OS (Gris-bleu discret pour ne pas concurrencer l'axe Y vert)
        const boneGeom = CustomSkeletonHelper.createUnitBoneGeometry();
        const boneMat = new THREE.MeshBasicMaterial({
            color: 0x88aacc,
            wireframe: true,
            depthTest: false,
            depthWrite: false,
            transparent: true,
            opacity: 0.25,
            toneMapped: false
        });
        this.boneMesh = new THREE.InstancedMesh(boneGeom, boneMat, this.bones.length);
        this.boneMesh.renderOrder = 998;
        this.boneMesh.frustumCulled = false;

        // 2. AXES 3D COMPLETS (Tiges épaisses + pointes de flèches en un seul InstancedMesh)
        const axesGeom = CustomSkeletonHelper.createSolidAxesGeometry();
        const axesMat = new THREE.MeshBasicMaterial({
            vertexColors: true,
            depthTest: false,
            depthWrite: false,
            transparent: true,
            opacity: 1.0,
            toneMapped: false
        });
        this.axesMesh = new THREE.InstancedMesh(axesGeom, axesMat, this.bones.length);
        this.axesMesh.renderOrder = 1000;
        this.axesMesh.frustumCulled = false;

        this.add(this.boneMesh);
        this.add(this.axesMesh);

        // Variables temporaires de calcul
        this._invWorld = new THREE.Matrix4();
        this._boneWorld = new THREE.Matrix4();
        this._pos = new THREE.Vector3();
        this._childPos = new THREE.Vector3();
        this._scale = new THREE.Vector3();
        this._coneMatrix = new THREE.Matrix4();
        this._axesMatrix = new THREE.Matrix4();
        this._vec = new THREE.Vector3();
        this._basisX = new THREE.Vector3();
        this._basisY = new THREE.Vector3();
        this._basisZ = new THREE.Vector3();
        this._boneAxisZ = new THREE.Vector3();
        this._tempMat = new THREE.Matrix4();

    }

    static createUnitBoneGeometry() {

        const geom = new THREE.ConeGeometry(0.1, 1.0, 4);
        geom.translate(0, 0.5, 0);
        return geom;

    }

    /**
     * Crée un repère 3D complet (cylindres épais + cônes) pour X (Rouge), Y (Vert), Z (Bleu)
     */
     
    static createSolidAxesGeometry() {

        const shaftRadius = 0.022;
        const shaftLength = 0.78;
        const tipRadius = 0.065;
        const tipLength = 0.22;

        const createAxis = (r, g, b, rotAxis, angle) => {
            const shaft = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLength, 6)
                .translate(0, shaftLength * 0.5, 0);
            const tip = new THREE.ConeGeometry(tipRadius, tipLength, 8)
                .translate(0, shaftLength + tipLength * 0.5, 0);

            if (rotAxis === 'z') {
                shaft.rotateZ(angle);
                tip.rotateZ(angle);
            } else if (rotAxis === 'x') {
                shaft.rotateX(angle);
                tip.rotateX(angle);
            }

            [shaft, tip].forEach((geom) => {
                const count = geom.attributes.position.count;
                const colors = new Float32Array(count * 3);
                for (let i = 0; i < count; i++) {
                    colors[i * 3] = r;
                    colors[i * 3 + 1] = g;
                    colors[i * 3 + 2] = b;
                }
                geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            });

            return [shaft, tip];
        };

        const parts = [
            ...createAxis(1.0, 0.12, 0.12, 'z', -Math.PI / 2), // +X Rouge vif
            ...createAxis(0.12, 1.0, 0.2, null, 0),            // +Y Vert vif
            ...createAxis(0.18, 0.5, 1.0, 'x', Math.PI / 2)    // +Z Bleu vif
        ];

        const merged = new THREE.BufferGeometry();
        let totalVerts = 0;
        let totalIndices = 0;

        parts.forEach((g) => {
            totalVerts += g.attributes.position.count;
            totalIndices += g.index.count;
        });

        const positions = new Float32Array(totalVerts * 3);
        const colors = new Float32Array(totalVerts * 3);
        const indices = new Uint16Array(totalIndices);

        let vOffset = 0;
        let iOffset = 0;

        parts.forEach((g) => {
            positions.set(g.attributes.position.array, vOffset * 3);
            colors.set(g.attributes.color.array, vOffset * 3);
            const idx = g.index.array;
            for (let i = 0; i < idx.length; i++) {
                indices[iOffset + i] = idx[i] + vOffset;
            }
            vOffset += g.attributes.position.count;
            iOffset += idx.length;
        });

        merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        merged.setIndex(new THREE.BufferAttribute(indices, 1));

        return merged;
    }

    setBoneGeometry(newGeometry) {

        this.boneMesh.geometry.dispose();
        this.boneMesh.geometry = newGeometry;

    }

    updateMatrixWorld(force) {

        this.root.updateMatrixWorld(true);
        this._invWorld.copy(this.matrixWorld).invert();

        for (let i = 0; i < this.bones.length; i++) {
            const bone = this.bones[i];

            this._boneWorld.multiplyMatrices(this._invWorld, bone.matrixWorld);
            this._pos.setFromMatrixPosition(this._boneWorld);

            const childBones = bone.children.filter((c) => c.isBone);
            let currentAxisSize = this.leafScale;

            if (childBones.length > 0) {
                this._childPos.set(0, 0, 0);
                for (const child of childBones) {
                    this._tempMat.multiplyMatrices(this._invWorld, child.matrixWorld);
                    this._vec.setFromMatrixPosition(this._tempMat);
                    this._childPos.add(this._vec);
                }
                this._childPos.divideScalar(childBones.length);

                const dist = this._pos.distanceTo(this._childPos);

                // Utilise la taille standard sur le corps, mais réduit proportionnellement sur les doigts
                currentAxisSize = Math.min(this.axisSize, Math.max(dist * 0.65, this.leafScale));

                if (dist > 0.0001) {
                    this._basisY.subVectors(this._childPos, this._pos).normalize();
                    this._boneAxisZ.setFromMatrixColumn(this._boneWorld, 2).normalize();

                    if (Math.abs(this._basisY.dot(this._boneAxisZ)) > 0.99) {
                        this._boneAxisZ.setFromMatrixColumn(this._boneWorld, 1).normalize();
                    }

                    this._basisX.crossVectors(this._basisY, this._boneAxisZ).normalize();
                    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();

                    this._coneMatrix.makeBasis(this._basisX, this._basisY, this._basisZ);
                    this._coneMatrix.scale(this._scale.set(dist, dist, dist));
                    this._coneMatrix.setPosition(this._pos);
                } else {
                    this._coneMatrix.copy(this._boneWorld).scale(
                        this._scale.set(this.leafScale, this.leafScale, this.leafScale)
                    );
                }
            } else {
                this._coneMatrix.copy(this._boneWorld);
                this._coneMatrix.multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
                this._coneMatrix.scale(this._scale.set(this.leafScale, this.leafScale, this.leafScale));
            }

            // 1. Repère 3D épais (tiges + pointes) aligné sur la vraie rotation locale de l'os
            this._axesMatrix.copy(this._boneWorld).scale(
                this._scale.set(currentAxisSize, currentAxisSize, currentAxisSize)
            );
            this.axesMesh.setMatrixAt(i, this._axesMatrix);

            // 2. Cône de structure du squelette
            this.boneMesh.setMatrixAt(i, this._coneMatrix);
        }

        this.axesMesh.instanceMatrix.needsUpdate = true;
        this.boneMesh.instanceMatrix.needsUpdate = true;

        super.updateMatrixWorld(force);

    }

    dispose() {

        if (this.boneMesh) {
            this.boneMesh.geometry.dispose();
            this.boneMesh.material.dispose();
            this.boneMesh.dispose();
        }

        if (this.axesMesh) {
            this.axesMesh.geometry.dispose();
            this.axesMesh.material.dispose();
            this.axesMesh.dispose();
        }

        this.removeFromParent();
        this.bones.length = 0;

    }
}
