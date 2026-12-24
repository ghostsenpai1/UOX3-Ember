/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 58: Energy Vortex (script 658)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( caster.skills.magery > 800 )
	{
		TriggerEvent( 6005, "SummonMagicCreature", caster, "energyvortex-summon", targX, targY, targZ, false, target );
	}
}

