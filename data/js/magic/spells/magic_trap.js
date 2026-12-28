/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 13: Magic Trap (script 613)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if( target.isContType && target.id != 0x0e75 )
	{
		target.SetMoreVar( "morez", 1, 1 );
		target.SetMoreVar( "morez", 2, TriggerEvent( 6005, "IsAosCombatEra" ) ? RandomNumber( 10, 50 ) : Math.floor( caster.skills.magery / 200 ));
		if( TriggerEvent( 6005, "IsAosCombatEra" ))
		{
			var difficulty = Math.floor( caster.skills.magery / 10 );
			target.SetMoreVar( "morez", 3, Math.max( 0, difficulty - 40 ));
			target.SetMoreVar( "morez", 4, Math.min( 120, difficulty + 10 ));
		}
		else
			target.SetMoreVar( "morez", 3, Math.floor( caster.skills.magery / 100 ));
		caster.SoundEffect( mSpell.soundEffect, true );
		target.StaticEffect( 0x376a, 0, 0x20 );
	}
	else if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( 663, sock.language ));
	}
}

