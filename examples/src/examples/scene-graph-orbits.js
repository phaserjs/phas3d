import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Solar-system style scene graph. Each child inherits its parent's
//  transform, so adjusting the moon offset doesn't affect the planet's
//  orbit; rotating the parent rotates everyone underneath.
export default class SceneGraphOrbitsScene extends Phaser.Scene
{
    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 6, 10 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x222233, intensity: 0.7, enabled: true });
        this.lights3d.addPoint({
            position: [ 0, 0, 0 ],
            color: 0xffe066, intensity: 3.0, range: 14
        });

        //  Sun: emissive, no lighting reaction.
        this.sun = this.add3D.cube({
            material: 'unlit',
            color: [ 1, 0.85, 0.3, 1 ],
            scale: 0.8
        });

        //  Planet pivot (rotation only) → planet body + moon pivot → moon.
        //  The pivots are pure Object3Ds; only the planet root is in the
        //  display list, the moon comes along through the scene graph.
        this.planetPivot = this.add3D.existing(new Phaser.GameObjects3D.Object3D());

        //  add3D.cube returns a node already attached to `displayList3D`.
        //  Reparenting it doesn't remove it from that list, so we drop it
        //  manually so the renderer doesn't walk it twice (once as a root,
        //  once via its new parent).
        this.planet = this.add3D.cube({
            material: 'lit',
            color: [ 0.4, 0.6, 1, 1 ],
            shading: 'smooth',
            scale: 0.5
        });
        this.add3D.remove(this.planet);
        this.planet.position.set(3.2, 0, 0);
        this.planetPivot.add(this.planet);

        this.moonPivot = new Phaser.GameObjects3D.Object3D();
        this.planet.add(this.moonPivot);

        this.moon = this.add3D.cube({
            material: 'lit',
            color: [ 0.85, 0.85, 0.85, 1 ],
            shading: 'flat',
            scale: 0.18
        });
        this.add3D.remove(this.moon);
        this.moon.position.set(1.0, 0, 0);
        this.moonPivot.add(this.moon);

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.sun.rotation.y += dt * 0.3;
        this.planetPivot.rotation.y += dt * 0.4;
        this.planet.rotation.y += dt * 1.2;
        this.moonPivot.rotation.y += dt * 2.8;

        if (this.hudTick(delta))
        {
            setHud(this, [
                'planetPivot ─ planet ─ moonPivot ─ moon',
                'Setting child.parent = parent threads the world matrix automatically.',
                'Sun is unlit + emissive-feel; planet & moon react to the central point light.'
            ], 'ok');
        }
    }
}
