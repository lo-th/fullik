import * as UIL from 'uil'
import * as FIK from '../src/FIK.module.js';

const N_demos = { '2D': 9, '3D': 13 }

const demos2d = []
for(let i=0; i<=N_demos['2D']; i++) demos2d.push('demo_'+i)

const demos3d = []
for(let i=0; i<=N_demos['3D']; i++) demos3d.push('demo_'+i)

const demosAdv = ['roller', 'human', 'robot', 'spider', 'creature']

let currentDemo = '' 
let currentType = ''

export class Ui {

	constructor( callback, demo = null, type = null  ) {

		if( this.isInit ) return

		this.callback = callback || null;

        currentType = type;

        //this.origin = location.origin


		const gui = new UIL.Gui({ w:240, topClose: 'left' });
        gui.add('title', { name:'FIK '+ FIK.REVISION, align:'center', weight:'bold', r:10 } );

        let g1 = gui.add('group', { name:'➜ DEMO 2D', mark:'#FAEE1E', select:'#575317', h:30, open: type==='2D' });
        this.l1 = g1.add( 'grid', { values:demos2d, selectable:true, unselectable:false, bsize:[110,30], spaces:[4,4], value: type==='2D'? demo:null } ).onChange( (v) => { this.load(v, '2D'); } )

        let g2 = gui.add('group', { name:'➜ DEMO 3D', mark:'#F68F1E', select:'#503411', h:30, open: type==='3D' });
        this.l2 = g2.add( 'grid', { values:demos3d, selectable:true, unselectable:false, bsize:[110,30], spaces:[4,4], value: type==='3D'? demo:null } ).onChange( (v) => { this.load(v, '3D'); } )

        let g3 = gui.add('group', { name:'➜ DEMO AVANCED', mark:'#EF1D26', select:'#4c130f', h:30, open: type==='ADV' });
        this.l3 = g3.add( 'grid', { values:demosAdv, selectable:true, unselectable:false, bsize:[110,30], spaces:[4,4], value: type==='ADV'? demo:null } ).onChange( (v) => { this.load(v, 'ADV'); } )

        if( type === 'ADV' ){ 
            currentDemo = 'ADV' + demo;
        } else {
            this.load( demo, type )
        }

        this.isInit = true;

	}

	load( name, type ){

		const demoId = type + '_' + name;
		if( demoId === currentDemo ) return;
        currentDemo = demoId;

        if( type === 'ADV' ){

            const path = currentType === 'ADV' ? './' + name + '.html' : './advanced/' + name + '.html';
            window.open( path, "_self" );

            //window.open(this.origin +"/examples/advanced/"+name+".html", "_self");

        } else {

            if( currentType==='ADV' ){

                //window.open(this.origin +"/examples/index.html#"+type+'_'+name, "_self");
                window.open( "../index.html#" + type + '_' + name, "_self" );

            } else {

                if(type==='2D') {this.l1.setValue(name); this.l2.setValue();}
                if(type==='3D') {this.l1.setValue(); this.l2.setValue(name);}

                const self = this;

                let url = './' + type.toLowerCase() + '/' + name +'.js';

                let xhr = new XMLHttpRequest();
                xhr.overrideMimeType('text/plain; charset=x-user-defined'); 
                xhr.open( 'GET', url, true );
                xhr.onload = function(){ 

                    if( self.callback ) self.callback( xhr.responseText, name, type )

                }
                xhr.send();

            }

        }

	}


}