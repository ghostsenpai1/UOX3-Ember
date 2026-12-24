/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 7: Reactive Armor (script 607)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 15, Math.floor( caster.skills.magery / 100 ), 0, 0 );
}

