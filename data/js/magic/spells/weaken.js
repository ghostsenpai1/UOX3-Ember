/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 8: Weaken (script 608)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	DoTempEffect( 0, sourceChar, target, 5, Math.floor( caster.skills.magery / 100 ), 0, 0 );
}

