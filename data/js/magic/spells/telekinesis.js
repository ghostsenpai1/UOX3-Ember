/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 21: Telekinesis (script 621)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if( target.isContType && target.GetMoreVar( "morez", 1 ) == 1 )
	{
		TriggerEvent( 6005, "TriggerMagicTrap", caster, target );
	}
	else if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( target.isContType ? 667 : 668, sock.language ));
	}
}

