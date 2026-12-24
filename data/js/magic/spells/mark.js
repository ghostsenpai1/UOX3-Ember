/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 45: Mark (script 645)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	if( !ValidateObject( target ) || !target.isItem )
		return;

	var sock = caster.socket;
	var language = sock != null ? sock.language : 0;
	if( target.isLockedDown )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 774, sock.language ));
		}
		return;
	}
	if( target.type == 49 )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 710, sock.language ));
		}
		return;
	}

	var casterMulti = caster.multi;
	if( ValidateObject( casterMulti ))
	{
		if( !casterMulti.IsOnOwnerList( caster ))
		{
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( 9034, sock.language ));
			}
			return;
		}
		if( !GetServerSetting( "MarkRunesInMultis" ))
		{
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( 9035, sock.language ));
			}
			return;
		}
		target.SetTag( "multiSerial", String( casterMulti.serial ));
		target.name = GetDictionaryEntry( 684, language ).replace( /%s/gi, casterMulti.name );
	}
	else
	{
		target.morex = caster.x;
		target.morey = caster.y;
		target.morez = caster.z;
		target.more = caster.worldnumber;
		target.more0 = caster.instanceID;
		target.name = caster.region.name
			? GetDictionaryEntry( 684, language ).replace( /%s/gi, caster.region.name )
			: GetDictionaryEntry( 685, language );
		target.id = 0x1f14;
	}
	if( sock != null )
	{
		sock.SysMessage( GetDictionaryEntry( 686, sock.language ));
	}
}

