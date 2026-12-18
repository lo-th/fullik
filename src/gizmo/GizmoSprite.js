import { CanvasTexture, SpriteMaterial, Sprite } from 'three';

const _textureCache = {};

// Gère la génération et le cache des textures Canvas (circle, square, disc) ainsi que la création des poignées Sprite.

export class GizmoSprite {

	static getTexture( shape = 'circle' ) {

		if ( _textureCache[ shape ] ) return _textureCache[ shape ];

		const size = 128;
		const canvas = document.createElement( 'canvas' );
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext( '2d' );
		const c = size / 2;

		if ( shape === 'square' ) {
			const pad = size * 0.2;
			const w = size - pad * 2;
			ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
			ctx.fillRect( pad, pad, w, w );
			ctx.lineWidth = 8;
			ctx.strokeStyle = '#ffffff';
			ctx.strokeRect( pad, pad, w, w );
			ctx.beginPath();
			ctx.arc( c, c, 7, 0, Math.PI * 2 );
			ctx.fillStyle = '#ffffff';
			ctx.fill();
		} else if ( shape === 'disc' ) {
			const radius = size * 0.34;
			ctx.beginPath();
			ctx.arc( c, c, radius, 0, Math.PI * 2 );
			ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
			ctx.fill();
			ctx.lineWidth = 6;
			ctx.strokeStyle = '#ffffff';
			ctx.stroke();
		} else {
			const radius = size * 0.36;
			ctx.beginPath();
			ctx.arc( c, c, radius, 0, Math.PI * 2 );
			ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
			ctx.fill();
			ctx.lineWidth = 8;
			ctx.strokeStyle = '#ffffff';
			ctx.stroke();
			ctx.beginPath();
			ctx.arc( c, c, 7, 0, Math.PI * 2 );
			ctx.fillStyle = '#ffffff';
			ctx.fill();
		}

		const texture = new CanvasTexture( canvas );
		_textureCache[ shape ] = texture;
		return texture;

	}

	static create( color = 0x00ff88, scale = 0.21, shape = 'circle' ) {

		const material = new SpriteMaterial( {
			map: GizmoSprite.getTexture( shape ),
			color: color,
			transparent: true,
			depthTest: false,
			sizeAttenuation: true
		} );

		const sprite = new Sprite( material );
		sprite.scale.set( scale, scale, 1 );
		sprite.renderOrder = 999;
		return sprite;

	}

	static disposeCache() {

		for ( const key in _textureCache ) {
			_textureCache[ key ].dispose();
			delete _textureCache[ key ];
		}

	}

}
