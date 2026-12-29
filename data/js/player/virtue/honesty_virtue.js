/// <reference path="../../definitions.d.ts" />
// @ts-check
// add this script number to make lost items script=8027// honesty item

const honestyDiscounts = [ 0, 0.05, 0.10, 0.15 ];
function Honesty_Discount( level ) { return honestyDiscounts[level] || 0; }

const VirtueName = { Honesty: 7 };
const VirtueLevel = { None: 0, Seeker: 1, Follower: 2, Knight: 3 };

const honestyItemLifeTimeMS = 3 * 60 * 60 * 1000;
const honestyGainAnyTown = 30;
const honestyGainCorrectTown = 60;
const honestyGainOwner = 120;
const HonestyTownRegions = [ "Britain", "Yew", "Moonglow", "Trinsic", "Skara Brae", "New Magincia", "Jhelom", "Minoc" ];

/** @type { ( item: Item, townName: string, ownerName: string ) => void } */
function Honesty_OnLostItemCreated( item, townName, ownerName )
{
	if( !ValidateObject( item ))
		return;

	item.SetTag( "HonestyQuest", 1 );
	item.SetTag( "HonestyTown", townName ? townName : "" );
	item.SetTag( "HonestyOwner", ownerName ? ownerName : "" );
	item.SetTag( "HonestyExpire", "0" );


}

/** @type { ( item: Item ) => { valid: boolean, expired: boolean, reason: string } } */
function Honesty_CheckLostItem( item )
{
	var r = { valid: false, expired: false, reason: "" };

	if( !ValidateObject( item ) || !item.isItem )
	{
		r.reason = "Not an item.";
		return r;
	}

	var flag = item.GetTag( "HonestyQuest" );
	if( flag !== 1 && flag !== "1" )
	{
		r.reason = "Not a Honesty quest item.";
		return r;
	}

	var expireTag = item.GetTag( "HonestyExpire" );
	var expireTime = Number( expireTag );
	if( expireTag === null || expireTag === undefined || !isFinite( expireTime ) || expireTime < 0 )
	{
		// If no expire set, treat as invalid quest item
		r.reason = "Honesty item missing expire tag.";
		return r;
	}

	var now = Date.now();
	if( expireTime > 0 && now >= expireTime )
	{
		r.expired = true;
		r.reason = "The time limit for returning this item has passed.";
		return r;
	}

	r.valid = true;
	return r;
}

/** @type { ( pUser: Character, item: Item, boxTown: string ) => void } */
function HonestyTurnInLostItem( pUser, item, boxTown, ownerReturn )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 7 ) || !ValidateObject( pUser ) || pUser.dead || !ValidateObject( item ))
		return false;

	var pSocket = pUser.socket;
	if( !pSocket )
		return false;

	var check = Honesty_CheckLostItem( item );
	if( !check.valid )
	{
		if( check.expired )
		{
			ExpireLostItem( item );
			pSocket.SysMessage( GetDictionaryEntry( 30143, pSocket.language )); // This item is no longer a Honesty quest item.

		}
		else
		{
			pSocket.SysMessage( GetDictionaryEntry( 30144, pSocket.language )); // This is not a lost item.
		}
		return false;
	}

	var itemTown = item.GetTag( "HonestyTown" ) || "";
	var ownerName = item.GetTag( "HonestyOwner" ) || "";

	// Determine base gain
	var gain = honestyGainAnyTown;

	// Double credit if the item town matches the box town (case insensitive)
	if( boxTown && itemTown &&
		Honesty_NormalizeTown( boxTown ) == Honesty_NormalizeTown( itemTown ) )
	{
		gain = honestyGainCorrectTown;
	}

	if( ownerReturn ) gain = honestyGainOwner;

	// Award Honesty through helper
	var result = TriggerEvent( 8020, "Virtue_Award", pUser, VirtueName.Honesty, gain );

	// "You place the item in the lost and found. You have gained some Honesty!"
	if( result && result.success ) pSocket.SysMessage( GetDictionaryEntry( 30145, pSocket.language ));

	if( result && result.success && result.gainedPath )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30146, pSocket.language )); // You have gained a path in Honesty!
	}

	// Consume the item
	item.Delete();
	return true;
}

/** @type { ( thingCreated: BaseObject, thingType: 0 | 1 ) => void } */
function onCreateDFN( objMade, objType )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 7 ))
		return;

	if( !ValidateObject( objMade ) || !objMade.isItem )
		return;

	// If this is a Lost & Found box, do NOT treat it as a lost item
	if( objMade.GetTag( "HonestyQuest" )) return;
	var boxTown = objMade.GetTag( "LostTownBox" );
	if( boxTown === 1 )
	{
		// It is a bank box, skip lost-item logic
		return;
	}

	// 1) Check if DFN already specified town/owner explicitly
	var town  = objMade.GetTag( "HonestyTown" );
	var owner = objMade.GetTag( "HonestyOwner" );

	// 2) No explicit town set. Pick a random town from HonestyTownRegions.
	var townNames = HonestyTownRegions;
	if( townNames.length === 0 )
	{
		// No towns configured; give up
		return;
	}

	var idx = RandomNumber( 0, townNames.length - 1 );
	if( !town ) town = townNames[idx];

	// Store on item for later use
	objMade.SetTag("HonestyTown", town);

	// 3) If owner not set yet, try to pick a random vendor from that town region
	var vend = Honesty_FindVendorForTown( town, objMade.worldnumber, objMade.instanceID );
	if( !owner && ValidateObject( vend ))
	{
		owner = vend.name;
		objMade.SetTag( "HonestyOwner", owner );
		objMade.SetTag( "HonestyOwnerSerial", vend.serial.toString() );
	}

	// 4) Finally, mark the item as a Honesty quest item
	Honesty_OnLostItemCreated( objMade, town.toString(), owner ? owner.toString() : "" );
}

/** @type { ( objMade: BaseObject, spawnRegion: any ) => void } */
function onSpawn( objMade, spawnRegion )
{
	onCreateDFN( objMade, 0 );
}

function Honesty_NormalizeTown( name )
{
	return String( name || "" ).toLowerCase().replace( /^the town of /, "" ).replace( /^new magincia$/, "magincia" );
}

function Honesty_ReturnToOwner( player, npc, item )
{
	if( !ValidateObject( player ) || !ValidateObject( npc ) || !ValidateObject( item ) ||
		!player.InRange( npc, 2 ) || !player.CanSee( npc ) || Number( item.GetTag( "HonestyOwnerSerial" )) !== npc.serial )
		return false;
	return HonestyTurnInLostItem( player, item, "", true );
}

// Internal search state for vendor lookup
var Honesty_FindVendorTargetRegionID = -1;
var Honesty_FoundVendors = [], Honesty_FallbackVendors = [];
var Honesty_VendorWorld = -1, Honesty_VendorInstance = -1;
/** @type { ( ch: Character ) => boolean } */
function Honesty_IsVendor( ch )
{
	if( !ValidateObject( ch ) || !ch.npc )
		return false;

	var vendTag = ch.GetTag( "HonestyVendor" );
	if( ch.isShop || vendTag === 1 || vendTag === "1" )
		return true;

	return false;
}

/** @type { ( townName: string ) => Character | null } */
function Honesty_FindVendorForTown( townName, world, instance )
{
	var regionID = Honesty_NormalizeTown( townName );
	if( !regionID )
		return null;

	Honesty_FoundVendors = []; Honesty_FallbackVendors = [];
	Honesty_FindVendorTargetRegionID = regionID;
	Honesty_VendorWorld = world; Honesty_VendorInstance = instance;

	// This will call onIterate for every CHARACTER in the world
	IterateOver( "CHARACTER" );

	Honesty_FindVendorTargetRegionID = -1;

	if( Honesty_FoundVendors.length === 0 ) Honesty_FoundVendors = Honesty_FallbackVendors;
	if( Honesty_FoundVendors.length === 0 ) return null;

	var idx = RandomNumber( 0, Honesty_FoundVendors.length - 1 );
	return Honesty_FoundVendors[idx];
}

/** @type { ( obj: Character | Item, mSock: Socket ) => boolean } */
function onIterate( charCheck )
{
	if( !ValidateObject( charCheck ))
		return false;

	// If we are not currently doing a Honesty vendor search, bail
	if( Honesty_FindVendorTargetRegionID === -1 )
		return false;

	if( !charCheck.npc || charCheck.worldnumber !== Honesty_VendorWorld || charCheck.instanceID !== Honesty_VendorInstance )
		return false;

	var reg = charCheck.region;
	if( !reg )
		return false;

	if( !Honesty_IsVendor( charCheck )) return false;
	Honesty_FallbackVendors.push( charCheck );
	if( Honesty_NormalizeTown( reg.name ) === Honesty_FindVendorTargetRegionID )
		Honesty_FoundVendors.push( charCheck );

	// We return false so IterateOver keeps going and finds more options
	return false;
}

/** @type { ( myObj: BaseObject, pSocket: Socket ) => string } */
function onTooltip( myObj, pSocket )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 7 ) || !ValidateObject( myObj ) || !myObj.isItem )
		return "";

	// If this is a Lost & Found box, do NOT treat it as a lost item
	var boxTown = myObj.GetTag( "LostTownBox" );
	if( boxTown === 1 )
	{
		// It is a bank box, skip lost-item logic
		return "";
	}

	// Only show tooltip for Honesty quest items
	var flag = myObj.GetTag( "HonestyQuest" );
	if( flag !== 1 && flag !== "1" )
		return "";

	var text = "A lost item. Return it to its owner or a town's lost and found box to gain Honesty.";

	// Town and owner are revealed by Forensic Evaluation, not the public tooltip.
	// Time remaining before it stops being a quest item
	var expireTag = myObj.GetTag( "HonestyExpire" );
	if( expireTag !== null && expireTag !== undefined )
	{
		var expireTime = Number( expireTag );
		if( isFinite( expireTime ) && expireTime > 0 )
		{
			var now = Date.now();
			var remainingMs = expireTime - now;

			if( remainingMs <= 0 )
			{
				text += "\nThe time limit for returning this item has passed.";
			}
			else
			{
				var mins = Math.floor( remainingMs / 60000 );
				if( mins < 1 )
				{
					text += "\nYou have less than a minute to return this item.";
				}
				else
				{
					text += "\nYou have about " + mins + " minute";
					if( mins !== 1 )
						text += "s";
					text += " to return this item.";
				}
			}
		}
	}

	// If you wanted to force a cliloc template (like uses remaining: %i):
	// myObj.SetTempTag( "clilocTooltip", 1042971 ); // ~1_NOTHING~
	// But plain text is fine, so we just return the text.

	return text;
}

// TrueUO starts the return window when a picked-up item reaches a player's
// inventory, not when a drag is initiated (which can be bounced by the core).
function onPickup(item,player)
{
	if(TriggerEvent(8020,"Virtue_Enabled",7) && ValidateObject(item) && ValidateObject(player) &&
		!player.npc && Number(item.GetTag("HonestyQuest"))===1 && Number(item.GetTag("HonestyExpire"))===0)
	{
		item.KillJSTimer(2,8027);
		item.StartTimer(250,2,8027);
	}
	return true;
}
function StartReturnWindow(item)
{
	if(!TriggerEvent(8020,"Virtue_Enabled",7) || Number(item.GetTag("HonestyQuest"))!==1 ||
		Number(item.GetTag("HonestyExpire"))!==0) return;
	// An item attached to the cursor has not reached an inventory yet.
	if(item.isItemHeld)
	{
		item.StartTimer(1000,2,8027);
		return;
	}
	const player=GetPackOwner(item,0);
	if(!ValidateObject(player) || player.npc) return;
	if(!item.GetTag("HonestyOwnerSerial"))
	{
		const vendor=Honesty_FindVendorForTown(item.GetTag("HonestyTown"),item.worldnumber,item.instanceID);
		if(ValidateObject(vendor))
		{
			item.SetTag("HonestyOwner",vendor.name);
			item.SetTag("HonestyOwnerSerial",String(vendor.serial));
		}
	}
	item.SetTag("HonestyExpire",String(Date.now()+honestyItemLifeTimeMS));
	if(player.socket) player.SysMessage("You have three hours to return this item for Honesty credit.");
	item.StartTimer(honestyItemLifeTimeMS,1,8027);
	item.Refresh();
}
function ExpireLostItem(item)
{
	if(!ValidateObject(item) || Number(item.GetTag("HonestyQuest"))!==1) return;
	for(const tag of ["HonestyQuest","HonestyTown","HonestyOwner","HonestyOwnerSerial","HonestyExpire"]) item.SetTag(tag,null);
	const owner=GetPackOwner(item,0);
	if(ValidateObject(owner) && owner.socket) owner.SysMessage("The lost item is now yours to keep.");
	item.Refresh();
}
function onStart(item)
{
	if(!ValidateObject(item) || Number(item.GetTag("HonestyQuest"))!==1) return;
	const expires=Number(item.GetTag("HonestyExpire"))||0;
	if(expires>0)
	{
		if(expires<=Date.now()) ExpireLostItem(item);
		else item.StartTimer(Math.min(honestyItemLifeTimeMS,expires-Date.now()),1,8027);
	}
	else if(ValidateObject(item.container)) StartReturnWindow(item);
}
function onTimer(item,id)
{
	if(!ValidateObject(item) || Number(item.GetTag("HonestyQuest"))!==1) return;
	if(id===2) { StartReturnWindow(item); return; }
	if(id!==1) return;
	const remaining=Number(item.GetTag("HonestyExpire"))-Date.now();
	if(remaining>0) item.StartTimer(Math.min(honestyItemLifeTimeMS,remaining),1,8027);
	else ExpireLostItem(item);
}
