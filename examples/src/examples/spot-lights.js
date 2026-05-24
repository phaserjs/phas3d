import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Three coloured spot lights sweep across a textured floor and a row of
//  cubes. Showcases the new `lights3d.addSpot` API: position + direction
//  + inner/outer cone, plus the smooth `smoothstep(cosOuter, cosInner)`
//  edge that makes the light feel like a real beam.
export default class SpotLightsScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'spot-floor', makeFloorCanvas());

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 5, 9 ], [ 0, 0, 0 ]);

        //  Dim ambient so the cones read against the rest of the scene.
        this.lights3d.setAmbient({ color: 0x101220, intensity: 0.6, enabled: true });
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });

        this.add3D.plane({
            texture: floorTex,
            scaleX: 16, scaleY: 1, scaleZ: 16
        });

        //  A row of crates so each spot lights several surfaces as it sweeps.
        for (let i = 0; i < 7; i++)
        {
            this.add3D.cube({
                material: 'lit',
                color: [ 0.85, 0.85, 0.95, 1 ],
                shading: 'smooth',
                x: -6 + i * 2, y: 0.6, z: 0,
                scale: 1.0
            });
        }

        //  Three coloured spots aimed at the floor at slightly different
        //  pitches. Inner / outer cone in radians; the spec defaults to
        //  outer = PI/4, inner = 0. We use a tighter inner so the centre
        //  reads bright and the skirt fades smoothly to nothing.
        const colours = [ 0xff5566, 0x66ccff, 0xffe066 ];
        this.spots = colours.map((color, i) => this.lights3d.addSpot({
            color,
            intensity: 4,
            range: 14,
            position: [ -5 + i * 5, 4.5, 0 ],
            direction: [ 0, -1, 0 ],
            innerCone: Math.PI / 14,    // ~12.8°
            outerCone: Math.PI / 7      // ~25.7°
        }));

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const t = time / 1000;
        this.spots.forEach((spot, i) =>
        {
            //  Spread the three spots around the row and have each one
            //  rake along the X axis at its own pace.
            const sweep = Math.sin(t * (0.6 + i * 0.25) + i) * 5;
            spot.setPosition(sweep, 4.0 + 0.4 * Math.cos(t + i), -2 + i * 2);
            //  Aim slightly forward so the cones drag a highlight across
            //  the cubes' faces, not just their tops.
            spot.setDirection(
                Math.sin(t * 0.8 + i) * 0.4,
                -1,
                -0.25
            );
        });

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'lights3d.addSpot({ position, direction, color, intensity, range, innerCone, outerCone })',
                `Active spots: ${this.lights3d.spots.length} / 4 (${this.spots.map((s, i) => '#' + i).join(' ')})`,
                `inner=${(Math.PI / 14).toFixed(3)}rad  outer=${(Math.PI / 7).toFixed(3)}rad`,
                `meshesDrawn=${stats.meshesDrawn}  drawCalls=${stats.drawCalls}`
            ], 'ok');
        }
    }
}
