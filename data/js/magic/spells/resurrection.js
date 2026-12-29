/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 59: Resurrection (script 659)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( target.dead )
	{
		target.Resurrect();
		if( !target.dead ) TriggerEvent( 8026, "Compassion_OnPlayerResurrect", caster, target );
	}
}

