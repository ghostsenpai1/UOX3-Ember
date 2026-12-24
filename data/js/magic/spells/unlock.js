/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 23: Unlock (script 623)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	if( target.divinelock )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 673, sock.language ));
		}
		return;
	}

	var unlockType = target.type == 8 ? 1 : ( target.type == 13 ? 12 : ( target.type == 64 ? 63 : -1 ));
	if( unlockType != -1 )
	{
		if( target.morey > 0 && target.GetMoreVar( "morey", 2 ) == 0 )
		{
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( 9102, sock.language ));
			}
			return;
		}
		var minSkill = target.GetMoreVar( "morey", 3 ) * 10;
		var maxSkill = target.GetMoreVar( "morey", 4 ) * 10;
		if( caster.CheckSkill( 25, minSkill, maxSkill > 0 ? maxSkill : caster.skillCaps.magery ))
		{
			target.type = unlockType;
			target.Refresh();
			caster.SoundEffect( mSpell.soundEffect, true );
			target.StaticEffect( 0x376a, 0, 0x20 );
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( unlockType == 1 ? 674 : 675, sock.language ));
			}
		}
		else if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 6092, sock.language ));
		}
	}
	else if( sock != null && target.type == 12 )
	{
		sock.SysMessage( GetDictionaryEntry( 937, sock.language ));
	}
	else if( sock != null && target.isContType )
	{
		sock.SysMessage( GetDictionaryEntry( 676, sock.language ));
	}
	else if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( 678, sock.language ));
	}
}

