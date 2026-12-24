/// <reference path="../../definitions.d.ts" />
// @ts-check
// Spell 22: Teleport (script 622)
function CastSpell( caster, sourceChar, target, mSpell, targX, targY, targZ )
{
	var sock = caster.socket;
	var destinationMulti = FindMulti( targX, targY, targZ, caster.worldnumber, caster.instanceID );
	if( ValidateObject( destinationMulti ) && destinationMulti.owner != caster && !caster.npc )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 670, sock.language ));
		}
		return;
	}
	if( sock != null )
	{
		var tileId = sock.GetWord( 17 );
		if( CheckTileFlag( tileId, 7 )) // TF_WET
		{
			sock.SysMessage( GetDictionaryEntry( 671, sock.language ));
			return;
		}
		if( CheckTileFlag( tileId, 28 )) // TF_ROOF
		{
			sock.SysMessage( GetDictionaryEntry( 672, sock.language ));
			return;
		}
	}
	if( caster.weight / 100 > caster.weightMax )
	{
		if( caster.mana < 20 )
		{
			if( sock != null )
			{
				sock.SysMessage( GetDictionaryEntry( 1386, sock.language ));
			}
			return;
		}
		caster.mana -= 20;
	}
	caster.StaticEffect( 0x372a, 0x09, 0x06 );
	TriggerEvent( 6003, "TeleportHelper", caster, targX, targY, targZ, caster.worldnumber, caster.instanceID, false );
	caster.SpellStaticEffect( mSpell );
}

