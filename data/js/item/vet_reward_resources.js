/// <reference path="../definitions.d.ts" />
// @ts-check

// Resource-producing house rewards. Store real-world seconds rather than server
// timers so the state survives a server restart. Only placed rewards accrue stock.
var resourceDay = 86400;

function VetResourceType( addon )
{
	var kind = String( addon.GetTag( "vetResourceKind" ));
	if( kind == "cart" )
		return Number( addon.GetTag( "VetDecorationChoice" )) >= 2 ? "gems" : "ingots";
	return kind;
}

function StartVetResource( addon )
{
	// Different cart variants have different resources. Keep their stock separate.
	var remainder = Number( addon.GetTag( "VetResourceRemainder_" + VetResourceType( addon )) || 0 );
	addon.SetTag( "VetResourceSince", String( Math.floor( Date.now() / 1000 ) - remainder ));
}

function UpdateVetResource( addon )
{
	var kind = VetResourceType( addon );
	var stockTag = "VetResourceStock_" + kind;
	var stock = Number( addon.GetTag( stockTag ) || 0 );
	var now = Math.floor( Date.now() / 1000 );
	var since = Number( addon.GetTag( "VetResourceSince" ) || 0 );
	if( !since || since > now )
	{
		addon.SetTag( "VetResourceSince", String( now ));
		return stock;
	}
	var days = Math.floor(( now - since ) / resourceDay );
	if( days > 0 )
	{
		var daily = kind == "gems" || kind == "bandages" ? 5 : 10;
		stock = Math.min( daily * 10, stock + daily * days );
		addon.SetTag( stockTag, stock );
		addon.SetTag( "VetResourceSince", String( since + days * resourceDay ));
	}
	return stock;
}

function StopVetResource( addon )
{
	UpdateVetResource( addon );
	var since = Number( addon.GetTag( "VetResourceSince" ) || 0 );
	var remainder = since ? Math.max( 0, Math.min( resourceDay - 1, Math.floor( Date.now() / 1000 ) - since )) : 0;
	addon.SetTag( "VetResourceRemainder_" + VetResourceType( addon ), remainder );
	addon.SetTag( "VetResourceSince", null );
}

function CollectVetResource( pUser, addon )
{
	var socket = pUser.socket;
	if( !socket || pUser.dead || !ValidateObject( addon ) || !addon.isLockedDown ||
		!addon.InRange( pUser, 2 ) || Math.abs( addon.z - pUser.z ) >= 3 || !pUser.CanSee( addon ))
		return false;
	var house = addon.multi;
	if( !ValidateObject( house ) || !( house.IsOwner( pUser ) || house.IsOnOwnerList( pUser ) || house.IsOnFriendList( pUser )))
	{
		socket.SysMessage( "You are not allowed to access this." );
		return false;
	}
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "ml" ))
		return false;
	var kind = VetResourceType( addon );
	var stock = UpdateVetResource( addon );
	if( stock <= 0 )
	{
		socket.SysMessage( "There are no more resources available at this time." );
		return false;
	}
	// The anniversary basin uses the same persistent stock lifecycle, but
	// stages its distinct bandages without auto-stacking or ground fallback.
	if( kind == "bandages" )
	{
		var count = Math.min( stock, 5 );
		var backpack = pUser.pack;
		if( !ValidateObject( backpack ) || backpack.totalItemCount >= backpack.maxItems || backpack.weight + count * 100 > backpack.weightMax || pUser.weight + count * 100 > pUser.weightMax * 100 )
		{
			socket.SysMessage( "Make room in your backpack first." );
			return false;
		}
		var bandages = CreateDFNItem( null, null, "ember_eighth_healing_bandage", count, "ITEM", false, 0xffff, pUser.worldnumber, pUser.instanceID );
		if( !ValidateObject( bandages )) return false;
		bandages.container = backpack;
		if( !ValidateObject( bandages.container ) || bandages.container.serial != backpack.serial || backpack.weight > backpack.weightMax || backpack.totalItemCount > backpack.maxItems || pUser.weight > pUser.weightMax * 100 )
		{
			bandages.Delete();
			return false;
		}
		bandages.PlaceInPack( false );
		addon.SetTag( "VetResourceStock_bandages", stock - count );
		socket.SysMessage( "You collect " + count + " restorative bandages. Remaining: " + ( stock - count ));
		return false;
	}
	var section, hue = 0, resourceName = null;
	var amount = Math.min( stock, kind == "gems" ? 5 : 10 );
	if( kind == "logs" )
	{
		// Share harvesting's era-filtered material catalog, including disabled variants.
		var woods = TriggerEvent( 4038, "GetAvailableMaterialList", "wood" );
		if( !woods || !woods.length )
			return false;
		var wood = woods[RandomNumber( 0, woods.length - 1 )];
		section = wood.logSection;
		hue = wood.hue;
	}
	else if( kind == "ingots" )
	{
		// Use the same resource hues as the blacksmithing menu and recipe definitions.
		var metals = TriggerEvent( 4038, "GetAvailableMaterialList", "ore" );
		if( !metals || !metals.length )
			return false;
		var metal = metals[RandomNumber( 0, metals.length - 1 )];
		section = "0x1bf2";
		hue = metal.hue;
		resourceName = metal.label.toLowerCase() + " ingot";
	}
	else if( kind == "gems" )
	{
		// Ordinary and ML mining gems share the cart's gem supply.
		var gems = ["0x0f0f", "0x0f10", "0x0f11", "0x0f13", "0x0f15", "0x0f16", "0x0f18", "0x0f25", "0x0f26"];
		var advancedGems = TriggerEvent( 4038, "GetAvailableMaterialList", "advancedGems" );
		for( var i = 0; advancedGems && i < advancedGems.length; i++ )
			if( advancedGems[i].source == "mining" )
				gems.push( advancedGems[i].section );
		section = gems[RandomNumber( 0, gems.length - 1 )];
	}
	else
		return false;
	var pack = pUser.pack;
	if( !ValidateObject( pack ) || pack.totalItemCount >= pack.maxItems || pack.weight + amount * 200 > pack.weightMax )
	{
		socket.SysMessage( "Your backpack is full! Please make room and try again." );
		return false;
	}
	var resource = CreateDFNItem( socket, pUser, section, amount, "ITEM", true, hue );
	if( ValidateObject( resource ))
	{
		// Never debit stock before a successful delivery. If the engine placed the
		// material on the ground rather than in the pack, remove it and retry later.
		if( GetPackOwner( resource, 0 ) != pUser )
		{
			resource.Delete();
			return false;
		}
		if( resourceName )
			resource.name = resourceName;
		addon.SetTag( "VetResourceStock_" + kind, stock - amount );
		socket.SysMessage( "Resources remaining: " + ( stock - amount ));
	}
	return false;
}
