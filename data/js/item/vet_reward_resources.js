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
		var daily = kind == "gems" ? 5 : 10;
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
	var section, hue = 0, resourceName = null;
	var amount = Math.min( stock, kind == "gems" ? 5 : 10 );
	if( kind == "logs" )
	{
		// Ember currently defines ordinary logs only. Do not invent colored wood
		// until the actual advanced lumber resources and crafting support exist.
		section = "0x1bdd";
	}
	else if( kind == "ingots" )
	{
		// Use the same metal hues already used by Ember's ingot conversion scripts.
		var metals = [[0, "iron"], [0x973, "dull copper"], [0x966, "shadow iron"], [0x96d, "copper"],
			[0x972, "bronze"], [0x8a5, "gold"], [0x979, "agapite"], [0x89f, "verite"], [0x8ab, "valorite"]];
		var metal = metals[RandomNumber( 0, metals.length - 1 )];
		section = "0x1bf2";
		hue = metal[0];
		resourceName = metal[1] + " ingot";
	}
	else if( kind == "gems" )
	{
		// Only the existing ordinary gem DFNs, until advanced gems are available.
		var gems = ["0x0f0f", "0x0f10", "0x0f11", "0x0f13", "0x0f15", "0x0f16", "0x0f18", "0x0f25", "0x0f26"];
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
