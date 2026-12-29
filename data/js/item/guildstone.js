/// <reference path="../definitions.d.ts" />
// @ts-check
// Guildstone Deed/Stone
/** @type { ( user: Character, iUsing: Item ) => boolean } */
function CanPlaceGuildStone( pUser, iUsed )
{
	// Check if object is in player's backpack
	var pSocket = pUser.socket;
	if ( pUser.visible == 1 || pUser.visible == 2 )
	{
		pUser.visible = 0;
	}
	if( pSocket != null && ValidateObject( iUsed ) && iUsed.isItem )
	{
		if( iUsed.id == 0x14F0 || iUsed.id == 0x1869 )
		{
			var itemOwner = GetPackOwner( iUsed, 0 );
			if( itemOwner == null || itemOwner.serial != pUser.serial )
			{
				pSocket.SysMessage( GetDictionaryEntry( 1763, pSocket.language )); // That item must be in your backpack before it can be used.
				return false;
			}

			// Check if player is actually in a house
			var iMulti = pUser.multi;
			if( !ValidateObject( iMulti ) || !iMulti.IsInMulti( pUser ))
			{
				// Player vendors can only be placed in houses!
				pSocket.SysMessage( GetDictionaryEntry( 2723, pSocket.language )); // Guildstones can only be placed in houses!
				return false;
			}

			// Make sure player has access to actually placing a guildstone in the house
			if( !iMulti.IsOwner( pUser ))
			{
				// Only the house owner can guildstones in a house!
				pSocket.SysMessage( GetDictionaryEntry( 2724, pSocket.language )); // Only the house owner can place a guildstone in a house!
				return false;
			}

			// Check that the player is not already in a guild
			if( iUsed.id == 0x14F0 && pUser.guild != null )
			{
				pSocket.SysMessage( GetDictionaryEntry( 173, pSocket.language )); // You are already in a guild!
				return false;
			}

			// Check that the house doesn't already have a guildstone in it
			var tempItem;
			for( tempItem = iMulti.FirstItem(); !iMulti.FinishedItems(); tempItem = iMulti.NextItem() )
			{
				if( !ValidateObject( tempItem ))
					continue;

				if( tempItem.type == 202 && tempItem.id == 0x0ED5 )
				{
					pSocket.SysMessage( GetDictionaryEntry( 2725, pSocket.language )); // You cannot place any additional guildstones in this house!
					return false;
				}
			}

			// Make sure player is not trying to place the guildstone too close to a door!
			// Check for nearby doors
			var foundDoor = AreaItemFunction( "checkForNearbyDoors", pUser, 3, pSocket );
			if( foundDoor )
			{
				pSocket.SysMessage( GetDictionaryEntry( 2726, pSocket.language )); // You cannot place a guildstone adjacent to a door!
				return false;
			}

			return true;
		}
	}

	return false;
}

function onUseChecked( pUser, iUsed )
{
	if( !ValidateObject( pUser ) || !pUser.socket || pUser.dead || !ValidateObject( iUsed ))
	{
		return false;
	}

	// Existing guildstone
	if( iUsed.id === 0x0ED5 )
	{
		if( !pUser.guild || pUser.guild.id !== iUsed.more || !pUser.InRange( iUsed, 2 )
			|| pUser.worldnumber !== iUsed.worldnumber || pUser.instanceID !== iUsed.instanceID )
		{
			pUser.SysMessage( "You must be near your own guildstone." );
		}
		else
		{
			TriggerEvent( 7510, "OpenGuildMenu", pUser );
		}
	}
	// Guildstone deed (legacy eras)
	else if( iUsed.id === 0x14F0 )
	{
		if( TriggerEvent( 7510, "ModernGuilds" ))
		{
			pUser.SysMessage( "Guilds are now founded using the Guild button on your paperdoll." );
		}
		else if( CanPlaceGuildStone( pUser, iUsed ))
		{
			TriggerEvent( 7510, "OpenGuildMenu", pUser, iUsed );
		}
	}
	// Guildstone transporter
	else if( iUsed.id === 0x1869 )
	{
		TriggerEvent( 7510, "TransportStone", pUser, iUsed );
	}

	return false;
}

function checkForNearbyDoors( pUser, itemToCheck, pSocket )
{
	if( ValidateObject( itemToCheck ))
	{
		if(( itemToCheck.type == 12 || itemToCheck.type == 13 ))
		{
			if( itemToCheck.z > pUser.z && itemToCheck.z - pUser.z >= 20 )
			{
				// Ignore doors on floors above
				return false;
			}
			else if( itemToCheck.z < pUser.z && pUser.z - itemToCheck.z >= 20 )
			{
				// Ignore doors on floors below, too!
				return false;
			}

			if( itemToCheck.isDoorOpen )
			{
				// Make sure to check against the distance from the door in it's closed state, rather than it's open state!
				var origX = itemToCheck.x  - itemToCheck.GetTag( "DOOR_X" );
				var origY = itemToCheck.y  - itemToCheck.GetTag( "DOOR_Y" );
				if( Math.abs( pUser.x - origX ) <= 2 && Math.abs( pUser.y - origY ) <= 2 )
					return true;
			}

			if( pUser.DistanceTo( itemToCheck ) <= 2 )
				return true;
		}
	}
	return false;
}
