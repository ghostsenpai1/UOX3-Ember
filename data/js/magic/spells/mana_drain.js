/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 31: Mana Drain (script 631)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !TriggerEvent( 6000, "CheckResist", caster, target, 4 ))
	{
		target.mana = Math.max( 0, target.mana - Math.floor( caster.skills.magery / 35 ));
	}
}

