/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 64: Summon Water Elemental (script 664)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.skills.magery > 800 )
	{
		TriggerEvent( 6005, "SummonMagicCreature", caster, "waterele-summon", caster.x + 1, caster.y + 1, caster.z, true, null );
	}
}

