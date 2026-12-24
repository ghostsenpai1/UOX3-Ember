/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 44: Invisibility (script 644)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	target.SetInvisible( 2, GetServerSetting( "InvisibilityTimer" ) * 1000 );
	if( !target.npc )
	{
		target.InvalidateAttacker();
	}
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

