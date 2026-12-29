/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 44: Invisibility (script 644)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( target.GetTempTag( "HumilityResistPenalty" ) && TriggerEvent( 8020, "Virtue_Enabled", 0 ))
	{
		if( caster.socket ) caster.socket.SysMessage( "The target cannot become invisible while on the Path of Humility." );
		return;
	}
	target.SetInvisible( 2, GetServerSetting( "InvisibilityTimer" ) * 1000 );
	if( !target.npc )
	{
		target.InvalidateAttacker();
	}
	TriggerEvent( 6005, "FlagBeneficialCrime", caster, target );
}

