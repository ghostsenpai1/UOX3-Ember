/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 63: Summon Fire Elemental (script 663)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.skills.magery > 800 )
	{
		TriggerEvent( 6005, "SummonMagicCreature", caster, "firele-summon", caster.x + 1, caster.y + 1, caster.z, true, null );
	}
}

