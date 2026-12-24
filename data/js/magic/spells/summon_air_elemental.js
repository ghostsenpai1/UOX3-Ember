/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 60: Summon Air Elemental (script 660)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.skills.magery > 800 )
	{
		TriggerEvent( 6005, "SummonMagicCreature", caster, "airele-summon", caster.x + 1, caster.y + 1, caster.z, true, null );
	}
}

