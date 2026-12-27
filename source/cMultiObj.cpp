//o------------------------------------------------------------------------------------------------o
//|	File		-	cMultiObj.cpp
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Version History
//|
//|						1.0		28th July, 2000
//|						Very basically fleshed out
//|						Owner, ban list and object inside support included
//|						Note that lockdown stuff is NOT persistent yet, needs support later on
//|						Best place would be world loading, any locked down objects flagged at time added to multi
//|
//|						1.1		28th August, 2000
//|						Function declaration headers
//|						Addition of SetMaxLockDowns
//|
//|						1.2		30th November, 2000
//|						Changed lock downs to a vector, and full vector support added
//|						Save needs modification
//|
//| 					1.3		25th September 2003
//|						Added CBoatObj as a derived class of CMultiObj to simplify some processes in the cBoat class
//o------------------------------------------------------------------------------------------------o
#include "uox3.h"
#include "cScript.h"
#include "CJSMapping.h"
#include "CJSEngine.h"
#include "PartySystem.h"
#include "regions.h"
#include "cServerDefinitions.h"
#include "ssection.h"
#include <classes.h>
#include <CPacketSend.h>
#include <algorithm>
#include <array>
#include <fstream>
#include <sstream>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <tuple>
#include "mapstuff.h"
#include "osunique.hpp"
const UI16	DEFMULTI_MAXLOCKDOWNS	= 256;
const UI16	DEFMULTI_MAXSECURECONTAINERS = 4;
const UI16	DEFMULTI_MAXFRIENDS = 50;
const UI16	DEFMULTI_MAXGUESTS = 50;
const UI16	DEFMULTI_MAXOWNERS = 8;
const UI16	DEFMULTI_MAXBANS = 50;
const UI16	DEFMULTI_MAXVENDORS = 10;
const UI16	DEFMULTI_MAXTRASHCONTAINERS = 1;
const UI16	DEFMULTI_BANX = 0;
const UI16	DEFMULTI_BANY = 0;
const time_t DEFMULTI_TRADETIMESTAMP = static_cast<time_t>( -1 );

const UI08 HOUSEPRIV_OWNER	= 0;
const UI08 HOUSEPRIV_BANNED = 1;
const UI08 HOUSEPRIV_FRIEND = 2;
const UI08 HOUSEPRIV_GUEST = 3;

CMultiObj::CMultiObj() : CItem(), deed( "" ), maxLockdowns( DEFMULTI_MAXLOCKDOWNS ), maxSecureContainers( DEFMULTI_MAXSECURECONTAINERS ),
			maxFriends( DEFMULTI_MAXFRIENDS ), maxGuests( DEFMULTI_MAXGUESTS ), maxOwners( DEFMULTI_MAXOWNERS ), maxBans( DEFMULTI_MAXBANS ), maxVendors( DEFMULTI_MAXVENDORS ), 
			maxTrashContainers( DEFMULTI_MAXTRASHCONTAINERS ), banX( DEFMULTI_BANX ), banY( DEFMULTI_BANY ), isPublic( false ), tradeTimestamp( DEFMULTI_TRADETIMESTAMP )
{
	objType = OT_MULTI;
	housePrivList.clear();
}

CMultiObj::~CMultiObj()
{
	housePrivList.clear();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddToBanList()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a character to the ban list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddToBanList( CChar *toBan )
{
	// Restrictions handled through JS
	housePrivList[toBan] = HOUSEPRIV_BANNED;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveFromBanList()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a character from a ban list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveFromBanList( CChar *toRemove )
{
	std::map<CChar *, UI08>::iterator rIter = housePrivList.find( toRemove );
	if( rIter != housePrivList.end() )
	{
		if( rIter->second == HOUSEPRIV_BANNED )
		{
			housePrivList.erase( rIter );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::ClearBanList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Clears ban list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::ClearBanList( void )
{
	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_BANNED )
		{
			housePrivList.erase( it );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddAsOwner()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a player as an owner
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddAsOwner( CChar *newOwner )
{
	housePrivList[newOwner] = HOUSEPRIV_OWNER;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveAsOwner()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a character from the owner's list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveAsOwner( CChar *toRemove )
{
	std::map<CChar *, UI08>::iterator rIter = housePrivList.find( toRemove );
	if( rIter != housePrivList.end() )
	{
		if( rIter->second == HOUSEPRIV_OWNER )
		{
			housePrivList.erase( rIter );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::ClearOwnerList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Clears co-owner list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::ClearOwnerList( void )
{
	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_OWNER )
		{
			if( owner != it->first->GetSerial() ) // Don't clear primary house owner from list!
			{
				housePrivList.erase( it );
			}
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddAsFriend()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a player as a friend
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddAsFriend( CChar *newFriend )
{
	housePrivList[newFriend] = HOUSEPRIV_FRIEND;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveAsFriend()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a character from the friend list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveAsFriend( CChar *toRemove )
{
	std::map<CChar *, UI08>::iterator rIter = housePrivList.find( toRemove );
	if( rIter != housePrivList.end() )
	{
		if( rIter->second == HOUSEPRIV_FRIEND )
		{
			housePrivList.erase( rIter );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::ClearFriendList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Clears friend list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::ClearFriendList( void )
{
	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_FRIEND )
		{
			housePrivList.erase( it );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddAsGuest()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a player as a guest
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddAsGuest( CChar *newGuest )
{
	housePrivList[newGuest] = HOUSEPRIV_GUEST;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveAsGuest()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a character from the guest list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveAsGuest( CChar *toRemove )
{
	std::map<CChar *, UI08>::iterator rIter = housePrivList.find( toRemove );
	if( rIter != housePrivList.end() )
	{
		if( rIter->second == HOUSEPRIV_GUEST )
		{
			housePrivList.erase( rIter );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::ClearGuestList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Clears guest list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::ClearGuestList( void )
{
	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_GUEST )
		{
			housePrivList.erase( it );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsOnBanList()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if a character is on the ban list
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::IsOnBanList( CChar *toBan ) const
{
	std::map<CChar *, UI08>::const_iterator bIter = housePrivList.find( toBan );
	if( bIter != housePrivList.end() )
	{
		if( bIter->second == HOUSEPRIV_BANNED )
			return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsOnFriendList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if a character is on the friend list
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::IsOnFriendList( CChar *toCheck ) const
{
	std::map<CChar *, UI08>::const_iterator bIter = housePrivList.find( toCheck );
	if( bIter != housePrivList.end() )
	{
		if( bIter->second == HOUSEPRIV_FRIEND )
			return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsOnGuestList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if a character is on the guest list
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::IsOnGuestList( CChar *toCheck ) const
{
	std::map<CChar *, UI08>::const_iterator bIter = housePrivList.find( toCheck );
	if( bIter != housePrivList.end() )
	{
		if( bIter->second == HOUSEPRIV_GUEST )
			return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsOnOwnerList()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if the character is the owner or a co-owner
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::IsOnOwnerList( CChar *toFind ) const
{
	std::map<CChar *, UI08>::const_iterator oIter = housePrivList.find( toFind );
	if( oIter != housePrivList.end() )
	{
		if( oIter->second == HOUSEPRIV_OWNER )
			return true;
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::CheckForAccountCoOwnership()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if the player has another character on same account that co-owns house
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::CheckForAccountCoOwnership( CChar *mChar ) const
{
	UI16 accountNum = mChar->GetAccountNum();
	std::map<CChar *, UI08>::const_iterator oIter;
	for( oIter = housePrivList.begin(); oIter != housePrivList.end(); ++oIter )
	{
		if( ValidateObject( oIter->first ))
		{
			// Check if account number of character in list matches our player's account number, and
			// that the character is stored in the list with owner privilege
			if( oIter->first->GetAccountNum() == accountNum && oIter->second == HOUSEPRIV_OWNER )
			{
				// Make sure it's not the actual owner of the house, though
				if( !IsOwner( oIter->first ))
					return true;
			}
		}
	}
	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsOwner()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns true if the character is the actual owner of the house, and not a co-owner
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::IsOwner( CChar *toFind ) const
{
	return ( owner == toFind->GetSerial() );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddToMulti()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds an item or character to the multi
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddToMulti( CBaseObject *toAdd )
{
	if( toAdd->GetObjType() == OT_CHAR )
	{
		charInMulti.Add( static_cast<CChar *>( toAdd ));
	}
	else
	{
		itemInMulti.Add( static_cast<CItem *>( toAdd ));
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveFromMulti()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes an item or character from the multi, if possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveFromMulti( CBaseObject *toRemove )
{
	if( toRemove->GetObjType() == OT_CHAR )
	{
		charInMulti.Remove( static_cast<CChar *>( toRemove ));
		if( CanBeObjType( OT_BOAT ) && charInMulti.Num() == 0 )
		{
			if(( static_cast<CBoatObj *>( this ))->GetMoveType() != -1 )
			{
				( static_cast<CBoatObj *>( this ))->SetMoveType( 0 );
			}
		}
	}
	else
	{
		if( static_cast<CItem *>( toRemove )->GetTempVar( CITV_MORE ) != serial ) // Prevent doors and signs from being accidentally removed from house!
		{
			itemInMulti.Remove( static_cast<CItem *>( toRemove ));
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetLockdownCount()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the locked down items
//o------------------------------------------------------------------------------------------------o
size_t CMultiObj::GetLockdownCount( void ) const
{
	if( UsesAosStorage() )
		return GetAosLockdownStorage() + GetSecureContainerCount() + GetVendorCount() * 10;
	return lockedList.size();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxLockdowns()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of possible lockdowns
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxLockdowns( void ) const
{
	return UsesAosStorage() ? GetAosMaxLockdowns() : maxLockdowns;
}

// AoS capacity and shared storage. Keep the legacy limits independent.
bool CMultiObj::UsesAosStorage() const
{
	return GetObjType() == OT_MULTI && cwmWorldState->ServerData()->ExpansionCoreShardEra() >= ER_AOS;
}

SI32 CMultiObj::GetAosHouseRole( CChar *character ) const
{
	if( !ValidateObject( character )) return -1;
	if( character->IsGM() || IsOwner( character )) return 4;
	auto primary = GetOwnerObj();
	if( ValidateObject( primary ) && !character->IsNpc() && !primary->IsNpc() &&
		character->GetAccountNum() != 0xFFFF && character->GetAccountNum() == primary->GetAccountNum() )
		return 4;
	// AoS bans apply to the account, not just the specific character.
	for( const auto &entry : housePrivList )
	{
		if( entry.second == HOUSEPRIV_BANNED && ValidateObject( entry.first ) &&
			( entry.first == character || ( !character->IsNpc() && !entry.first->IsNpc() &&
			character->GetAccountNum() != 0xFFFF && entry.first->GetAccountNum() == character->GetAccountNum() )))
			return -1;
	}
	if( IsOnOwnerList( character )) return 3;
	if( IsOnFriendList( character )) return 2;
	if( IsOnGuestList( character )) return 1;
	return 0;
}

bool CMultiObj::CanAccessAosSecure( CChar *character, CItem *item ) const
{
	if( !UsesAosStorage() ) return true;
	const auto role = GetAosHouseRole( character );
	if( role == 4 ) return true;
	if( role < 0 || ( role == 0 && !GetPublicStatus() )) return false;
	for( auto current = item; ValidateObject( current ); )
	{
		if( std::find( secureContainerList.begin(), secureContainerList.end(), current ) != secureContainerList.end() )
		{
			// Strongboxes have their own individual ownership.
			if( current->GetMovable() == 2 && ( current->GetId() == 0x09A8 || current->GetId() == 0x0E80 ))
				return current->GetOwnerObj() == character;
			const auto tag = current->GetTag( "AosHouseAccess" );
			const auto level = tag.m_ObjectType == TAGMAP_TYPE_INT && tag.m_IntValue >= 1 && tag.m_IntValue <= 4 ? tag.m_IntValue : 4;
			return level == 1 || role >= level;
		}
		auto parent = current->GetCont();
		if( !ValidateObject( parent ) || !parent->CanBeObjType( OT_ITEM )) break;
		current = static_cast<CItem *>( parent );
	}
	return true;
}

UI16 CMultiObj::GetAosMaxStorage() const
{
	if( aosMaxStorage != 0xFFFF )
		return aosMaxStorage;
	if( GetId() >= 0x53EC && GetId() <= 0x547B )
	{
		auto section = FileLookup->FindEntry( "HOUSE " + std::to_string( 10000 + GetId() - 0x53EC ), house_def );
		if( section != nullptr )
			for( const auto &entry : section->collection() )
				if( oldstrutil::upper( entry->tag ) == "AOSMAXSTORAGE" )
					return static_cast<UI16>( std::stoul( entry->data, nullptr, 0 ));
	}
	switch( GetId() )
	{
		case 0x4064: return 425;
		case 0x4066: return 425;
		case 0x4068: return 425;
		case 0x406A: return 425;
		case 0x406C: return 425;
		case 0x406E: return 425;
		case 0x4070: return 0;
		case 0x4072: return 0;
		case 0x4074: return 1370;
		case 0x4076: return 1370;
		case 0x4078: return 1370;
		case 0x407A: return 2119;
		case 0x407C: return 2625;
		case 0x407E: return 4076;
		case 0x408C: return 1370;
		case 0x4BB8: return 500;
		case 0x4098: return 580;
		case 0x40A2: return 425;
		case 0x40A0: return 425;
		case 0x409E: return 1100;
		case 0x409C: return 850;
		case 0x409A: return 1100;
		case 0x4096: return 1370;
		default: return maxLockdowns;
	}
}

UI16 CMultiObj::GetAosMaxLockdowns() const
{
	return aosMaxLockdowns != 0xFFFF ? aosMaxLockdowns : GetAosMaxStorage() / 2;
}

int CMultiObj::AosStorageKind( CItem *item ) const
{
	if( UsesAosStorage() && ValidateObject( item ))
	{
		auto crate = AosMovingCrateRoot( item );
		if( ValidateObject( crate ) && crate == GetAosMovingCrate() ) return 4;
	}
	for( CBaseObject *obj = item; ValidateObject( obj ); )
	{
		if( obj->CanBeObjType( OT_CHAR ))
			return static_cast<CChar *>( obj )->GetNpcAiType() != AI_PLAYERBARKEEPER && std::find( vendorList.begin(), vendorList.end(), static_cast<CChar *>( obj )) != vendorList.end() ? 3 : 0;
		if( !obj->CanBeObjType( OT_ITEM ))
			break;
		auto cont = static_cast<CItem *>( obj );
		if( std::find( secureContainerList.begin(), secureContainerList.end(), cont ) != secureContainerList.end() )
			return 2;
		if( std::find( lockedList.begin(), lockedList.end(), cont ) != lockedList.end() )
			return 1;
		obj = cont->GetCont();
	}
	return 0;
}

size_t CMultiObj::GetAosLockdownStorage() const
{
	size_t count = 0;
	for( auto item : lockedList )
	{
		if( !ValidateObject( item ) || std::find( secureContainerList.begin(), secureContainerList.end(), item ) != secureContainerList.end() ) continue;
		auto parent = item->GetCont();
		if( ValidateObject( parent ) && parent->CanBeObjType( OT_ITEM ) && AosStorageKind( static_cast<CItem *>( parent )) != 0 )
			continue;
		count += 1 + GetTotalItemCount( item );
	}
	return count;
}

size_t CMultiObj::GetAosSecureStorage() const
{
	size_t count = 0;
	for( auto item : secureContainerList )
		if( ValidateObject( item ) && item->GetType() != IT_TRASHCONT )
			count += GetTotalItemCount( item );
	return count;
}

size_t CMultiObj::GetAosVendorStorage() const
{
	size_t count = 0;
	for( auto vendor : vendorList )
		if( ValidateObject( vendor ) && vendor->GetNpcAiType() != AI_PLAYERBARKEEPER )
			count += GetTotalItemCount( vendor->GetPackItem() );
	return count;
}

bool CMultiObj::IsAosCustomizationActive() const
{
    return UsesAosStorage() && HC_IsHouseCustomizationActive( GetSerial() );
}

size_t CMultiObj::GetAosStoredVendorCount() const
{
    if( !UsesAosStorage() ) return 0;
    return std::count_if( vendorList.begin(), vendorList.end(), [this]( CChar *vendor ){
        return ValidateObject( vendor ) && vendor->GetNpcAiType() != AI_PLAYERBARKEEPER && static_cast<SERIAL>( vendor->GetTag( "AosRelocationHouse" ).m_IntValue ) == GetSerial();
    });
}

size_t CMultiObj::GetBarkeepCount() const
{
    return std::count_if( vendorList.begin(), vendorList.end(), []( CChar *npc ){
        return ValidateObject( npc ) && npc->GetNpcAiType() == AI_PLAYERBARKEEPER;
    });
}

size_t CMultiObj::GetAosStoredBarkeepCount() const
{
    if( !UsesAosStorage() ) return 0;
    return std::count_if( vendorList.begin(), vendorList.end(), [this]( CChar *npc ){
        return ValidateObject( npc ) && npc->GetNpcAiType() == AI_PLAYERBARKEEPER &&
            static_cast<SERIAL>( npc->GetTag( "AosRelocationHouse" ).m_IntValue ) == GetSerial();
    });
}

CItem *AosMovingCrateRoot( CItem *item )
{
    for( auto current = item; ValidateObject( current ); )
    {
        if( current->GetTag( "AosMovingCrateHouse" ).m_IntValue != 0 )
            return current;
        auto parent = current->GetCont();
        if( !ValidateObject( parent ) || !parent->CanBeObjType( OT_ITEM )) break;
        current = static_cast<CItem *>( parent );
    }
    return nullptr;
}

CMultiObj *AosMovingCrateHouse( CItem *crate )
{
    if( !ValidateObject( crate )) return nullptr;
    auto obj = CalcItemObjFromSer( static_cast<SERIAL>( crate->GetTag( "AosMovingCrateHouse" ).m_IntValue ));
    if( !ValidateObject( obj ) || obj->GetObjType() != OT_MULTI ) return nullptr;
    auto house = static_cast<CMultiObj *>( obj );
    return house->GetAosMovingCrate() == crate ? house : nullptr;
}

CItem *CMultiObj::GetAosMovingCrate() const
{
    auto crate = CalcItemObjFromSer( static_cast<SERIAL>( GetTag( "AosMovingCrate" ).m_IntValue ));
    return ValidateObject( crate ) && crate->GetTag( "AosMovingCrateHouse" ).m_IntValue == static_cast<SI32>( GetSerial() ) ? crate : nullptr;
}

size_t CMultiObj::GetAosMovingCrateStorage() const
{
    if( !UsesAosStorage() ) return 0;
    auto crate = GetAosMovingCrate();
    if( !ValidateObject( crate )) return 0;
    size_t count = 0;
    for( auto item : crate->GetContainsList()->collection() )
        if( ValidateObject( item ))
            count += GetTotalItemCount( item ) + ( item->GetTag( "AosPackingBox" ).m_IntValue == 1 ? 0 : 1 );
    return count;
}

size_t CMultiObj::GetAosStorage() const
{
    return GetAosLockdownStorage() + GetSecureContainerCount() + GetAosSecureStorage() + GetAosVendorStorage() + GetAosMovingCrateStorage();
}

bool CMultiObj::CanAddAosStorage( CItem *destination, CItem *item ) const
{
	if( !UsesAosStorage() || !ValidateObject( destination ) || !ValidateObject( item ))
		return true;
	const int target = AosStorageKind( destination );
	if( target == 0 ) return true;
	if( target == 4 ) return false;
	const int source = AosStorageKind( item );
	const size_t amount = 1 + GetTotalItemCount( item );
	return ( source != 0 || GetAosStorage() + amount <= GetAosMaxStorage() ) &&
		( target != 1 || source == 1 || GetLockdownCount() + amount <= GetMaxLockdowns() );
}



//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetTrashContainerCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the locked down items
//o------------------------------------------------------------------------------------------------o
size_t CMultiObj::GetTrashContainerCount( void ) const
{
	return trashContainerList.size();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxTrashContainers()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of possible trash containers
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxTrashContainers( void ) const
{
	return maxTrashContainers;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetVendorCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the player vendors in the multi
//o------------------------------------------------------------------------------------------------o
size_t CMultiObj::GetVendorCount( void ) const
{
	return std::count_if( vendorList.begin(), vendorList.end(), []( CChar *npc ){ return ValidateObject( npc ) && npc->GetNpcAiType() != AI_PLAYERBARKEEPER; });
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxVendors()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a player vendor from the multi
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxVendors( void ) const
{
	return maxVendors;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetFriendCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the amount of friends of multi
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetFriendCount( void )
{
	UI16 friendCount = 0;
	for( std::map<CChar *, UI08>::iterator rIter = housePrivList.begin(); rIter != housePrivList.end(); ++rIter )
	{
		if( rIter->second == HOUSEPRIV_FRIEND )
		{
			friendCount++;
		}
	}
	return friendCount;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxFriends()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of friends multi can have
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxFriends( void ) const
{
	return maxFriends;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetGuestCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the amount of guests of multi
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetGuestCount( void )
{
	UI16 guestCount = 0;
	for( std::map<CChar *, UI08>::iterator rIter = housePrivList.begin(); rIter != housePrivList.end(); ++rIter )
	{
		if( rIter->second == HOUSEPRIV_GUEST )
		{
			guestCount++;
		}
	}
	return guestCount;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxGuests( void )
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of guests multi can have
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxGuests( void ) const
{
	return maxGuests;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetBanCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the amount of banned players of multi
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetBanCount( void )
{
	UI16 banCount = 0;
	for( std::map<CChar *, UI08>::iterator rIter = housePrivList.begin(); rIter != housePrivList.end(); ++rIter )
	{
		if( rIter->second == HOUSEPRIV_BANNED )
		{
			banCount++;
		}
	}
	return banCount;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxBans()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of banned players multi can have
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxBans( void ) const
{
	return maxBans;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetOwnerCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the amount of co-owners of multi
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetOwnerCount( void )
{
	UI16 ownerCount = 0;
	for( std::map<CChar *, UI08>::iterator rIter = housePrivList.begin(); rIter != housePrivList.end(); ++rIter )
	{
		if( rIter->second == HOUSEPRIV_OWNER )
		{
			// Don't count primary house owner as co-owner
			if( rIter->first->GetSerial() != owner )
			{
				ownerCount++;
			}
		}
	}
	return ownerCount;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxOwners()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of co-owners multi can have
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxOwners( void ) const
{
	return maxOwners;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::LockDownItem()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Locks down an item toLock
//o------------------------------------------------------------------------------------------------o
auto CMultiObj::LockDownItem( CItem *toLock ) -> void
{
	if( !ValidateObject( toLock ) || ( UsesAosStorage() && AosMovingCrateRoot( toLock ) != nullptr )) return;
	const size_t amount = 1 + GetTotalItemCount( toLock );
	const int kind = AosStorageKind( toLock );
	if( restoringHouseStorage || ( UsesAosStorage() ?
		( kind != 2 && kind != 3 && ( kind == 1 || ( GetLockdownCount() + amount <= GetMaxLockdowns() && GetAosStorage() + amount <= GetAosMaxStorage() ))) :
		lockedList.size() < maxLockdowns ))
	{
		auto iter = std::find_if( lockedList.begin(), lockedList.end(), [toLock]( CItem *entry )
		{
			return entry == toLock;
		});
		if( iter == lockedList.end() )
		{
			toLock->LockDown( this );
			toLock->Dirty( UT_UPDATE );
			lockedList.push_back( toLock );
			if( UsesAosStorage() && !restoringHouseStorage )
			{
				for( auto child : toLock->GetContainsList()->collection() )
					if( ValidateObject( child )) LockDownItem( child );
			}

		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::ReleaseItem()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Unlocks a locked down item
//o------------------------------------------------------------------------------------------------o
auto CMultiObj::ReleaseItem( CItem *toRemove ) -> void
{
	auto iter = std::find_if( lockedList.begin(), lockedList.end(), [toRemove]( const CItem *entry )
	{
		return toRemove == entry;
	});
	if( iter != lockedList.end() )
	{
		toRemove->Dirty( UT_UPDATE );
		lockedList.erase( iter );
		toRemove->SetMovable( 1 ); // Default to "always movable" for released items
		toRemove->SetDecayTime( cwmWorldState->ServerData()->BuildSystemTimeValue( tSERVER_DECAYINHOUSE ));
		if( UsesAosStorage() )
		{
			for( auto child : toRemove->GetContainsList()->collection() )
				if( ValidateObject( child )) ReleaseItem( child );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddTrashContainer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a trash container to the multi's trash container list
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddTrashContainer( CItem *toAdd )
{
	if( trashContainerList.size() < maxTrashContainers )
	{
		auto iter = std::find_if( trashContainerList.begin(), trashContainerList.end(), [toAdd]( CItem *entry )
		{
			return entry == toAdd;
		});
		if( iter == trashContainerList.end() )
		{
			trashContainerList.push_back( toAdd );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveTrashContainer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Unlocks a locked down item
//o------------------------------------------------------------------------------------------------o
auto CMultiObj::RemoveTrashContainer( CItem *toRemove ) -> void
{
	auto iter = std::find_if( trashContainerList.begin(), trashContainerList.end(), [toRemove]( CItem *entry )
	{
		return toRemove == entry;
	});
	if( iter != trashContainerList.end() )
	{
		trashContainerList.erase( iter );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::AddVendor()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Adds a player vendor to the multi
//o------------------------------------------------------------------------------------------------o
void CMultiObj::AddVendor( CChar *toAdd )
{
	if( !ValidateObject( toAdd )) return;
    const bool barkeep = toAdd->GetNpcAiType() == AI_PLAYERBARKEEPER;
    if( restoringHouseStorage || ( barkeep ?
        ( cwmWorldState->ServerData()->ExpansionCoreShardEra() >= ER_TD && !CanBeObjType( OT_BOAT ) && GetPublicStatus() && GetBarkeepCount() < 2 ) :
        ( UsesAosStorage() ? GetLockdownCount() + 10 <= GetMaxLockdowns() : GetVendorCount() < maxVendors )))
	{
		auto iter = std::find_if( vendorList.begin(), vendorList.end(), [toAdd]( CChar *entry )
		{
			return entry == toAdd;
		});
		if( iter == vendorList.end() ) // Wasnt found, add it
		{
			toAdd->Dirty( UT_UPDATE );
			vendorList.push_back( toAdd );
            if( UsesAosStorage() && static_cast<SERIAL>( toAdd->GetTag( "AosRelocationHouse" ).m_IntValue ) == GetSerial() )
            {
                toAdd->SetMulti( this, false );
                toAdd->SetFrozen( true );
                toAdd->SetVisible( VT_PERMHIDDEN );
            }
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::RemoveVendor()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a player vendor from the multi
//o------------------------------------------------------------------------------------------------o
void CMultiObj::RemoveVendor( CChar *toRemove )
{
	auto iter = std::find_if( vendorList.begin(), vendorList.end(), [toRemove]( CChar *entry )
	{
		return toRemove == entry;
	});
	if( iter != vendorList.end() )
	{
		toRemove->Dirty( UT_UPDATE );
		vendorList.erase(iter);
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetPublicStatus()
//|	Function	-	CMultiObj::SetPublicStatus()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets the public status of the multi - either true (public) or false (private)
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::GetPublicStatus( void ) const
{
	return isPublic;
}
void CMultiObj::SetPublicStatus( bool newBool )
{
	isPublic = newBool;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetBuildTimestamp()
//|	Function	-	CMultiObj::SetBuildTimestamp()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets the timestamp for when the multi was built
//o------------------------------------------------------------------------------------------------o
std::string CMultiObj::GetBuildTimestamp( void ) const
{
	if( buildTimestamp > 0 )
	{
		char tempTimestamp[100];
		struct tm curtime;
		lcltime( buildTimestamp, curtime );
		strftime( tempTimestamp, 50, "%F at %T", &curtime );
		return tempTimestamp;
	}
	else
		return "Unknown";
}
void CMultiObj::SetBuildTimestamp( time_t newTime )
{
	if( newTime && newTime > 0 )
	{
		buildTimestamp = newTime;
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetTradeTimestamp()
//|	Function	-	CMultiObj::SetTradeTimestamp()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets the timestamp for when the multi was last traded between players
//o------------------------------------------------------------------------------------------------o
std::string CMultiObj::GetTradeTimestamp( void ) const
{
	if( tradeTimestamp > 0 )
	{
		char tempTimestamp[100];
		struct tm curtime;
		lcltime( tradeTimestamp, curtime );
		strftime( tempTimestamp, 50, "%F at %T", &curtime );
		return tempTimestamp;
	}
	else
		return "Never";
}
void CMultiObj::SetTradeTimestamp( time_t newTime )
{
	tradeTimestamp = newTime;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetSecureContainerCount()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns a count of the amount of secure containers in the multi
//o------------------------------------------------------------------------------------------------o
size_t CMultiObj::GetSecureContainerCount( void ) const
{
	return secureContainerList.size();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetMaxSecureContainers()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Returns the maximum number of possible secure containers for a house
//o------------------------------------------------------------------------------------------------o
UI16 CMultiObj::GetMaxSecureContainers( void ) const
{
	return maxSecureContainers;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::IsSecureContainer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Checks if item is a secure container
//o------------------------------------------------------------------------------------------------o
auto CMultiObj::IsSecureContainer( CItem *toCheck ) -> bool
{
	auto rValue = false;
	auto iter = std::find_if( secureContainerList.begin(), secureContainerList.end(), [toCheck]( CItem *entry )
	{
		return toCheck == entry;
	});
	if( iter != secureContainerList.end() )
	{
		rValue = true;
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SecureContainer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Secures specified container
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SecureContainer( CItem *toSecure )
{
	if( !ValidateObject( toSecure ) || ( UsesAosStorage() && AosMovingCrateRoot( toSecure ) != nullptr )) return;
	if( restoringHouseStorage || ( UsesAosStorage() ?
		( AosStorageKind( toSecure ) == 0 && toSecure->GetCont() == nullptr &&
		GetLockdownCount() + 1 <= GetMaxLockdowns() && GetAosStorage() + 1 + GetTotalItemCount( toSecure ) <= GetAosMaxStorage() ) :
		secureContainerList.size() < maxSecureContainers ))
	{
		auto iter = std::find_if( secureContainerList.begin(), secureContainerList.end(), [toSecure]( CItem *entry )
		{
			return entry == toSecure;
		});
		if( iter == secureContainerList.end() )
		{
			secureContainerList.push_back( toSecure );
			if( toSecure->GetType() != 87 && !( UsesAosStorage() && toSecure->GetMovable() == 2 &&
				( toSecure->GetId() == 0x09A8 || toSecure->GetId() == 0x0E80 ))) // Trash barrels and existing strongboxes keep their movable state.
			{
				toSecure->LockDown( UsesAosStorage() ? this : nullptr );
			}
			toSecure->Dirty( UT_UPDATE );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::UnsecureContainer()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Unsecures a secured container
//o------------------------------------------------------------------------------------------------o
auto CMultiObj::UnsecureContainer( CItem *toUnsecure ) -> void
{
	auto iter = std::find_if( secureContainerList.begin(), secureContainerList.end(), [toUnsecure]( CItem *entry )
	{
		return toUnsecure == entry;
	});
	if( iter != secureContainerList.end() )
	{
		toUnsecure->Dirty( UT_UPDATE );
		secureContainerList.erase( iter );
		if( toUnsecure->GetType() != 87 ) // Trash container
		{
			toUnsecure->SetMovable( 1 );
			toUnsecure->SetDecayTime( cwmWorldState->ServerData()->BuildSystemTimeValue( tSERVER_DECAYINHOUSE ));
		}

	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::Save()
//|	Date		-	28th July, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Saves a multi out to disk. outStream is the file to write to
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::Save( std::ostream &outStream )
{
	bool rValue = false;
	if( !IsFree() )
	{
		rValue = true;
		auto [mapWidth, mapHeight] = Map->SizeOfMap( worldNumber );
		if( GetCont() != nullptr || ( GetX() > 0 && GetX() < mapWidth && GetY() < mapHeight ))
		{
			DumpHeader( outStream );
			DumpBody( outStream );
			DumpFooter( outStream );
		}
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::LoadRemnants()
//|	Date		-	20th January, 2002
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	After handling data specific load, other parts go here
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::LoadRemnants( void )
{
	bool rValue = CItem::LoadRemnants();

	// Add item weight if item doesn't have it yet
	if( GetWeight() <= 0 )
	{
		SetWeight( 0 );
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxLockdowns()
//|	Date		-	28th August, 2000
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of lockdowns possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxLockdowns( UI16 newValue )
{
	maxLockdowns = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxTrashContainers()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of trash containers possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxTrashContainers( UI16 newValue )
{
	maxTrashContainers = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxVendors()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of player vendors possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxVendors( UI16 newValue )
{
	maxVendors = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxSecureContainers()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of secure containers possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxSecureContainers( UI16 newValue )
{
	maxSecureContainers = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxBans()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of banned players possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxBans( UI16 newValue )
{
	maxBans = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxFriends()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of friends possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxFriends( UI16 newValue )
{
	maxFriends = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxGuests()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of guests possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxGuests( UI16 newValue )
{
	maxGuests = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetMaxOwners()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sets the maximum number of co-owners possible
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetMaxOwners( UI16 newValue )
{
	maxOwners = newValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::DumpHeader()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Dumps out the header for the CMultiObj
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::DumpHeader( std::ostream &outStream ) const
{
	outStream << "[HOUSE]" << '\n';
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::DumpBody()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writes out all CMultiObj specific information to a world
//|					file.  Also prints out the Item and BaseObject portions
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::DumpBody( std::ostream &outStream ) const
{
	CItem::DumpBody( outStream );

	const char newLine = '\n';

	// Hexadecimal Values
	outStream << std::hex;

	// Decimal / String Values
	outStream << std::dec;
	std::map<CChar *, UI08>::const_iterator oIter;
	for( oIter = housePrivList.begin(); oIter != housePrivList.end(); ++oIter )
	{
		if( ValidateObject( oIter->first ))
		{
			if( oIter->second == HOUSEPRIV_OWNER )
			{
				outStream << "Owner=";
			}
			else if( oIter->second == HOUSEPRIV_BANNED )
			{
				outStream << "Banned=";
			}
			else if( oIter->second == HOUSEPRIV_FRIEND )
			{
				outStream << "Friend=";
			}
			else if( oIter->second == HOUSEPRIV_GUEST )
			{
				outStream << "Guest=";
			}
			else
			{
				continue;
			}
			outStream << std::to_string( oIter->first->GetSerial() ) + newLine;
		}
	}
	outStream << "IsPublic=" + std::to_string(( isPublic ? 1 : 0 )) + newLine;
	outStream << "MaxBans=" + std::to_string( maxBans ) + newLine;
	outStream << "MaxFriends=" + std::to_string( maxFriends ) + newLine;
	outStream << "MaxGuests=" + std::to_string( maxGuests ) + newLine;

#if _MSC_VER
	std::for_each( lockedList.begin(), lockedList.end(), [&outStream, newLine]( CItem *entry )
#else
	std::for_each( lockedList.begin(), lockedList.end(), [&outStream]( CItem *entry )
#endif
	{
		if( ValidateObject( entry ))
		{
			outStream << "LockedItem=" + std::to_string( entry->GetSerial() ) + newLine;
		}
	});

#if _MSC_VER
	std::for_each( secureContainerList.begin(), secureContainerList.end(), [&outStream, newLine]( CItem *entry )
#else
	std::for_each( secureContainerList.begin(), secureContainerList.end(), [&outStream]( CItem *entry )
#endif
	{
		if( ValidateObject( entry ))
		{
			outStream << "SecureContainer=" + std::to_string( entry->GetSerial() ) + newLine;
		}

	});

	outStream << "MaxLockdowns=" + std::to_string( maxLockdowns ) + newLine;
	outStream << "AosMaxStorage=" + std::to_string( aosMaxStorage ) + newLine;
	outStream << "AosMaxLockdowns=" + std::to_string( aosMaxLockdowns ) + newLine;
	outStream << "MaxSecureContainers=" + std::to_string( maxSecureContainers ) + newLine;

	for( auto &vendor:vendorList )
	{
		if( ValidateObject( vendor ))
		{
			outStream << "Vendor=" + std::to_string( vendor->GetSerial() ) + newLine;
		}
	}

	outStream << "MaxVendors=" + std::to_string( maxVendors ) + newLine;

	// Add deedname= to the save :) We need a way to preserve the name of the item
	outStream << "DeedName=" + deed + newLine;
	outStream << "BuildTime=" + std::to_string( buildTimestamp ) + newLine;
	outStream << "TradeTime=" + std::to_string( tradeTimestamp ) + newLine;

	return true;
}


//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::HandleLine()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Processes a tag/data pair if it can.  If it can, returns
//|					true.  Otherwise, returns false.
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::HandleLine( std::string &UTag, std::string &data )
{
	bool rValue = CItem::HandleLine( UTag, data );
	auto csecs = oldstrutil::sections( data, "," );
	
	if( !rValue )
	{
		switch(( UTag.data()[0] ))
		{
			case 'A':
				if( UTag == "AOSMAXSTORAGE" || UTag == "AOSMAXLOCKDOWNS" )
				{
					const auto value = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					if( UTag == "AOSMAXSTORAGE" ) aosMaxStorage = value;
					else aosMaxLockdowns = value;
					rValue = true;
				}
				break;
			case 'B':
				if( UTag == "BANNED" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingBans.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				else if( UTag == "BUILDTIME" )
				{
					time_t buildTime = static_cast<time_t>( std::stoll( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					if( buildTime > 0 )
					{
						SetBuildTimestamp( buildTime );
					}
					rValue = true;
				}
				break;
			case 'C':
				if( UTag == "COOWNER" ) // Legacy tag for loading older data
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingOwners.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'D':
				if( UTag == "DEEDNAME" )
				{
					SetDeed( data );
					rValue = true;
				}
				break;
			case 'F':
				if( UTag == "FRIEND" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingFriends.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'G':
				if( UTag == "GUEST" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingGuests.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'I':
				if( UTag == "ISPUBLIC" )
				{
					SetPublicStatus( static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )) == 1 );
					rValue = true;
				}
				break;
			case 'L':
				if( UTag == "LOCKEDITEM" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingLockedItems.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'M':
				if( UTag == "MAXBANS" )
				{
					maxBans = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXFRIENDS" )
				{
					maxFriends = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXGUESTS" )
				{
					maxGuests = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXLOCKDOWNS" || UTag == "MAXLOCKEDDOWN" )
				{
					maxLockdowns = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXOWNERS" )
				{
					maxOwners = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXSECURECONTAINERS" )
				{
					maxSecureContainers = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				else if( UTag == "MAXVENDORS" )
				{
					maxVendors = static_cast<UI16>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					rValue = true;
				}
				break;
			case 'O':
				if( UTag == "OWNER" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingOwners.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'S':
				if( UTag == "SECURECONTAINER" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingSecureContainers.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'T':
				if( UTag == "TRADETIME" )
				{
					time_t tradeTime = static_cast<time_t>( std::stoll( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 ));
					if( tradeTime > 0 )
					{
						SetTradeTimestamp( tradeTime );
					}
					rValue = true;
				}
				break;
			case 'V':
				if( UTag == "VENDOR" )
				{
					// Store serial in a temporary vector until all objects have been loaded
					pendingVendors.push_back( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
		}
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::PostLoadProcessing()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Used to setup any pointers that may need adjustment following the loading of the world
//o------------------------------------------------------------------------------------------------o
void CMultiObj::PostLoadProcessing( void )
{
	// Ensure base class processing fires first
	CItem::PostLoadProcessing();

	// Helper lambda for resolving deferred Character/Item-lists
	auto ResolveObjects = [this]( std::vector<SERIAL>& pendingList, auto lookupFunc, auto action ) 
	{
		for( SERIAL ser : pendingList ) 
		{
			auto ptr = lookupFunc( ser );
			if( ValidateObject( ptr )) 
			{
				( this->*action )( ptr );
			}
		}
		pendingList.clear();
	};

	// Process deferred character-based lists
	ResolveObjects( pendingBans, CalcCharObjFromSer, &CMultiObj::AddToBanList );
	ResolveObjects( pendingOwners, CalcCharObjFromSer, &CMultiObj::AddAsOwner );
	ResolveObjects( pendingFriends, CalcCharObjFromSer, &CMultiObj::AddAsFriend );
	ResolveObjects( pendingGuests, CalcCharObjFromSer, &CMultiObj::AddAsGuest );
	restoringHouseStorage = true;
	ResolveObjects( pendingVendors, CalcCharObjFromSer, &CMultiObj::AddVendor );

	// Process deferred item-based lists
	ResolveObjects( pendingLockedItems, CalcItemObjFromSer, &CMultiObj::LockDownItem );
	ResolveObjects( pendingSecureContainers, CalcItemObjFromSer, &CMultiObj::SecureContainer );
	restoringHouseStorage = false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::SetOwner()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Ensures that newOwner is also on the house ownership list.
//o------------------------------------------------------------------------------------------------o
void CMultiObj::SetOwner( CChar *newOwner )
{
	RemoveSelfFromOwner(); // Remove multi from previous owner's list of owned items
	if( ValidateObject( newOwner ))
	{
		owner = newOwner->GetSerial();
		AddAsOwner( newOwner );
		AddSelfToOwner(); // Add multi to owner's list of owned items
	}
	else
	{
		owner = INVALIDSERIAL;
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::Cleanup()
//|	Date		-	26th September, 2001
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Makes sure that any items and chars inside the multi are removed
//o------------------------------------------------------------------------------------------------o
void CMultiObj::Cleanup( void )
{
	// Barkeeps are house employees, not pets that can survive house removal.
    const auto staff = vendorList;
    for( auto npc : staff )
        if( ValidateObject( npc ) && npc->GetNpcAiType() == AI_PLAYERBARKEEPER ) npc->Delete();
    // House decay/removal owns the lifecycle of its persistent packing crate.
	if( auto crate = GetAosMovingCrate(); ValidateObject( crate )) crate->Delete();
	for( CItem *iRemove = itemInMulti.First(); !itemInMulti.Finished(); iRemove = itemInMulti.Next() )
	{
		if( ValidateObject( iRemove ))
		{
			ItemTypes iType = iRemove->GetType();
			if( iType == IT_DOOR || iType == IT_LOCKEDDOOR || iType == IT_HOUSESIGN )
			{
				iRemove->Delete();
			}
			else
			{
				if( iRemove->IsLockedDown() )
				{
					iRemove->SetMovable( 1 );
				}
				iRemove->SetMulti( INVALIDSERIAL, false );
				iRemove->SetZ( GetZ() );
			}
		}
	}
	for( CChar *cRemove = charInMulti.First(); !charInMulti.Finished(); cRemove = charInMulti.Next() )
	{
		if( ValidateObject( cRemove ))
		{
			cRemove->SetMulti( INVALIDSERIAL, false );
			cRemove->SetZ( GetZ() );
		}
	}
	CItem::Cleanup();
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetDeed()
//|					void SetDeed( const std::string &newDeed )
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets item ID of multi's deed item, for converting multi to/from deed
//o------------------------------------------------------------------------------------------------o
std::string CMultiObj::GetDeed( void ) const
{
	return deed;
}
void CMultiObj::SetDeed( const std::string &newDeed )
{
	deed = newDeed;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::CanBeObjType()
//|	Date		-	24 June, 2004
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Indicates whether an object can behave as a particular type
//o------------------------------------------------------------------------------------------------o
bool CMultiObj::CanBeObjType( ObjectType toCompare ) const
{
	bool rValue = CItem::CanBeObjType( toCompare );
	if( !rValue )
	{
		if( toCompare == OT_MULTI )
		{
			rValue = true;
		}
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetBanX()
//|					CMultiObj::SetBanX()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets the X offset for multi's ban location
//o------------------------------------------------------------------------------------------------o
SI16 CMultiObj::GetBanX( void ) const
{
	return banX;
}
void CMultiObj::SetBanX( SI16 newValue )
{
	banX = newValue;
}
//o------------------------------------------------------------------------------------------------o
//|	Function	-	CMultiObj::GetBanY()
//|					CMultiObj::SetBanY()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets the Y offset for multi's ban location
//o------------------------------------------------------------------------------------------------o
SI16 CMultiObj::GetBanY( void ) const
{
	return banY;
}
void CMultiObj::SetBanY( SI16 newValue )
{
	banY = newValue;
}

GenericList<CChar *> * CMultiObj::GetOwnersOfMultiList( bool clearList )
{
	if( clearList )
	{
		ownersOfMulti.Clear();

		for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
		{
			++next_it;
			if( it->second == HOUSEPRIV_OWNER )
			{
				ownersOfMulti.Add( static_cast<CChar *>( it->first ));
			}
		}
	}

	return &ownersOfMulti;
}

GenericList<CChar *> * CMultiObj::GetFriendsOfMultiList( bool clearList )
{
	if( clearList )
	{
		friendsOfMulti.Clear();
	}

	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_FRIEND )
		{
			friendsOfMulti.Add( static_cast<CChar *>( it->first ));
		}
	}

	return &friendsOfMulti;
}

GenericList<CChar *> * CMultiObj::GetGuestsOfMultiList( bool clearList )
{
	if( clearList )
	{
		guestsOfMulti.Clear();
	}

	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_GUEST )
		{
			guestsOfMulti.Add( static_cast<CChar *>( it->first ));
		}
	}

	return &guestsOfMulti;
}

GenericList<CChar *> * CMultiObj::GetBannedFromMultiList( bool clearList )
{
	if( clearList )
	{
		bannedFromMulti.Clear();
	}

	for( auto it = housePrivList.cbegin(), next_it = it; it != housePrivList.cend(); it = next_it )
	{
		++next_it;
		if( it->second == HOUSEPRIV_BANNED )
		{
			bannedFromMulti.Add( static_cast<CChar *>( it->first ));
		}
	}

	return &bannedFromMulti;
}

GenericList<CChar *> * CMultiObj::GetCharsInMultiList( void )
{
	return &charInMulti;
}

GenericList<CItem *> * CMultiObj::GetItemsInMultiList( void )
{
	return &itemInMulti;
}

//o------------------------------------------------------------------------------------------------o
//|	Class		-	CBoatObj
//|	Date		-	25th September, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Version History
//|
//|					1.0		 		25th September, 2003
//|					Very basic, currently
//|					Simplifies some processes in cBoat class, eventually should allow
//|					easy removal of some generic containers in CItem class
//|
//|					1.1		 		28th October, 2003
//|					Added MoveType() to remove the need for CItem::Type2()
//|					Added MoveTime() instead of using CItem::GateTime()
//|					Changed Plank1() and Plank2() to Plank() using an array
//o------------------------------------------------------------------------------------------------o

const SERIAL		DEFBOAT_TILLER		= INVALIDSERIAL;
const SERIAL		DEFBOAT_HOLD		= INVALIDSERIAL;
const SI08			DEFBOAT_MOVETYPE	= 0;
const TIMERVAL		DEFBOAT_MOVETIME	= 0;

CBoatObj::CBoatObj() : CMultiObj(), tiller( DEFBOAT_TILLER ), hold( DEFBOAT_HOLD ),
moveType( DEFBOAT_MOVETYPE ), nextMoveTime( DEFBOAT_MOVETIME )
{
	planks[0] = planks[1] = INVALIDSERIAL;
	objType = OT_BOAT;
}

CBoatObj::~CBoatObj()
{
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::DumpHeader()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Dumps out the header for the CMultiObj
//o------------------------------------------------------------------------------------------------o
bool CBoatObj::DumpHeader( std::ostream &outStream ) const
{
	outStream << "[BOAT]" << '\n';
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::DumpBody()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writes out all CMultiObj specific information to a world
//|					file.  Also prints out the Item and BaseObject portions
//o------------------------------------------------------------------------------------------------o
bool CBoatObj::DumpBody( std::ostream &outStream ) const
{
	CMultiObj::DumpBody( outStream );

	// Hexadecimal Values
	outStream << std::hex;
	outStream << "Hold=" << "0x" << hold << '\n';
	outStream << "Planks=" << "0x" << planks[0] << ",0x" << planks[1] << '\n';
	outStream << "Tiller=" << "0x" << tiller << std::dec << '\n';

	// Decimal / String Values
	outStream << std::dec;
	return true;
}


//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::HandleLine()
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Processes a tag/data pair if it can.  If it can, returns
//|					true.  Otherwise, returns false.
//o------------------------------------------------------------------------------------------------o
bool CBoatObj::HandleLine( std::string &UTag, std::string &data )
{
	bool rValue = CMultiObj::HandleLine( UTag, data );
	if( !rValue )
	{
		auto csecs = oldstrutil::sections( data, "," );
		switch(( UTag.data()[0] ))
		{
			case 'M':
				if( UTag == "MOVETYPE" )
				{
					rValue = true;
				}
				break;
			case 'H':
				if( UTag == "HOLD" )
				{
					SetHold( static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( data, "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'P':
				if( UTag == "PLANKS" )
				{
					SetPlank( 0, static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( csecs[0], "//" )), nullptr, 0 )));
					SetPlank( 1, static_cast<UI32>( std::stoul( oldstrutil::trim( oldstrutil::removeTrailing( csecs[1], "//" )), nullptr, 0 )));
					rValue = true;
				}
				break;
			case 'T':
				if( UTag == "TILLER" )
				{
					SetTiller( oldstrutil::value<UI32>( data ));
					rValue = true;
				}
				break;
		}
	}
	return rValue;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::GetTiller()
//|					CBoatObj::SetTiller()
//|	Date		-	September 25, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets boat's Tiller item reference
//o------------------------------------------------------------------------------------------------o
SERIAL CBoatObj::GetTiller( void ) const
{
	return tiller;
}
void CBoatObj::SetTiller( SERIAL newVal )
{
	tiller = newVal;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::GetPlank()
//|					CBoatObj::SetPlank()
//|	Date		-	September 25, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets boat's Plank item reference
//o------------------------------------------------------------------------------------------------o
SERIAL CBoatObj::GetPlank( UI08 plankNum ) const
{
	SERIAL rValue = INVALIDSERIAL;
	if( plankNum < 2 )
	{
		rValue = planks[plankNum];
	}
	return rValue;
}
void CBoatObj::SetPlank( UI08 plankNum, SERIAL newVal )
{
	if( plankNum < 2 )
	{
		planks[plankNum] = newVal;
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::GetHold()
//|					CBoatObj::SetHold()
//|	Date		-	September 25, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets boat's Hold item reference
//o------------------------------------------------------------------------------------------------o
SERIAL CBoatObj::GetHold( void ) const
{
	return hold;
}
void CBoatObj::SetHold( SERIAL newVal )
{
	hold = newVal;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::GetMoveType()
//|					CBoatObj::SetMoveType()
//|	Date		-	October 28, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets boat's movement type. See BoatMoveType enum for full list
//o------------------------------------------------------------------------------------------------o
SI08 CBoatObj::GetMoveType( void ) const
{
	return moveType;
}
void CBoatObj::SetMoveType( SI08 newVal )
{
	moveType = newVal;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::GetMoveTime()
//|					CBoatObj::SetMoveTime()
//|	Date		-	October 28, 2003
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Gets/Sets time for when boat will move next
//o------------------------------------------------------------------------------------------------o
TIMERVAL CBoatObj::GetMoveTime( void ) const
{
	return nextMoveTime;
}
void CBoatObj::SetMoveTime( TIMERVAL newVal )
{
	nextMoveTime = newVal;
}
//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBoatObj::CanBeObjType()
//|	Date		-	24 June, 2004
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Indicates whether an object can behave as a particular type
//o------------------------------------------------------------------------------------------------o
bool CBoatObj::CanBeObjType( ObjectType toCompare ) const
{
	bool rValue = CMultiObj::CanBeObjType( toCompare );
	if( !rValue )
	{
		if( toCompare == OT_BOAT )
		{
			rValue = true;
		}
	}
	return rValue;
}
static std::unordered_map<SERIAL, HouseCustomSession> g_houseCustomSessions;
static const SI08 DESIGN_FOUNDATION_Z = 0;
static const UI16 CUSTOM_FOUNDATION_STEP_ID = 0x0751;
// other Emus foundations use the plain wooden post (0x0009) together with the
// south-facing dark wooden hanger (0x0B98) for their initial sign assembly.
static const UI16 CUSTOM_SIGNPOST_ID = 0x0009;
static const UI16 CUSTOM_SIGNHANGER_ID = 0x0B98;
static const UI16 CUSTOM_FOUNDATION_DIRT_ID = 0x31F4;
static const char *CUSTOM_SIGNPOST_ID_TAG = "customFoundationSignpostId";
static const char *CUSTOM_SIGNHANGER_ID_TAG = "customFoundationSignhangerId";
static const char *CUSTOM_SIGN_FIXTURE_TYPE_TAG = "customfoundationfixturetype";
static const SI32 CUSTOM_SIGN_FIXTURE_POST = 1;
static const SI32 CUSTOM_SIGN_FIXTURE_HANGER = 2;
static const UI16 CUSTOM_HOUSE_GOLD_ID = 0x0EED;
static const UI16 CUSTOM_HOUSE_COMMIT_CONFIRM_SCRIPT = 15008;
static const SI32 CUSTOM_HOUSE_COMPONENT_COST = 500;
static const SI32 CUSTOM_HOUSE_PRE_AOS_CUSTOMIZATION_COST = 10000;
static const char *CUSTOM_HOUSE_DESIGN_TAG = "customHouseDesign";
static const char *CUSTOM_HOUSE_DESIGN_STEPS_TAG = "customHouseDesignStoresFoundationSteps";
static const char *CUSTOM_HOUSE_EMPTY_DESIGN_TAG_VALUE = "empty";
static const char *CUSTOM_HOUSE_REVISION_TAG = "customHouseRevision";
static const char *CUSTOM_HOUSE_PRICE_TAG = "customHousePrice";
static const char *CUSTOM_HOUSE_PRICE_INITIALIZED_TAG = "customHousePriceInitialized";

UI16 HandleAutoStack( CItem *mItem, CItem *mCont, CSocket *mSock, CChar *mChar );

struct HouseStairComponent
{
    UI16 blockId;
    UI16 stairId;
    SI08 xStep;
    SI08 yStep;
};

struct HouseSupportInfo
{
    bool top;
    bool bottom;
    bool directSupports;
};

static void HC_AddFoundationStepTiles( HouseCustomSession &s );
static void HC_EnsureFoundationStepItems( CChar *chr, CItem *houseItem, CMultiObj *mMulti );
static void HC_EnsureFoundationSignFixtures( CChar *chr, CItem *houseItem, CMultiObj *mMulti );
static CItem *HC_CreateFoundationSignStatic( CItem *houseItem, CMultiObj *mMulti, UI16 id, SI16 x, SI16 y, SI08 z, const char *name );
static bool HC_IsPossibleFoundationSignSupportGraphic( UI16 id );
static void HC_RemoveCustomizerFootStairs( HouseCustomSession &s, CChar *chr, CItem *houseItem, CMultiObj *mMulti );
static CItem *HC_FindHouseSign( CItem *houseItem, CMultiObj *mMulti );
static bool HC_AddComponentStairs( HouseCustomSession &s, UI16 multiId, SI08 x, SI08 y, SI08 z );
static bool HC_AddExteriorStepMulti( HouseCustomSession &s, UI16 multiId, SI08 x, SI08 y, SI08 z );
static bool HC_FindStairComponent( UI16 multiId, HouseStairComponent &component );
static bool HC_IsKnownExteriorStepTile( UI16 id );
static bool HC_IsExteriorStepTile( UI16 id );
static bool HC_IsExteriorStepLocation( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z );
static bool HC_CanPlaceExteriorStepTile( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z );
static bool HC_IsStairComponentTile( UI16 id );
static bool HC_IsFloorComponentTile( UI16 id );
static bool HC_IsRoofComponentTile( UI16 id );
static bool HC_IsDoorComponentTile( UI16 id );
static bool HC_IsTeleporterComponentTile( UI16 id );
static bool HC_IsFixtureComponentTile( UI16 id );
static bool HC_IsPlaceableComponentTile( UI16 id );
static bool HC_OpenComponentFile( const std::string &fileName, std::ifstream &input, std::string &resolvedPath );
static void HC_LoadComponentIdsFromFile( std::unordered_set<UI16> &components, const std::string &componentFileName, size_t firstIndex, size_t lastIndex, bool enforceEra = true );
static bool HC_CanPlaceDesignTile( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z );
static bool HC_HasRequiredSupport( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z );
static bool HC_HasFloorOverlayAt( const std::vector<HouseTileEntry> &tiles, SI08 x, SI08 y, SI08 z );
static bool HC_HasExteriorStepReplacementAt( const HouseCustomSession &s, SI08 x, SI08 y );
static bool HC_CanBuildAt( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z );
static UI08 HC_DesignZToFloor( const HouseCustomSession &s, SI08 z );
static bool HC_DeleteStairs( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z );
static void HC_RemoveUnsupportedTiles( HouseCustomSession &s );
static bool HC_SanitizeDesignTiles( HouseCustomSession &s );
static void HC_ApplyFoundationBaseTiles( FoundationType fType, SI16 width, SI16 height, SI16 xCenter, SI16 yCenter, SI08 designZ, std::vector<HouseTileEntry> &baseTiles );
static void HC_RefreshHouseToClient( CSocket *sock, CItem *houseItem, CMultiObj *mMulti );
static bool HC_GetClassicHouseConvertFoundationId( UI16 oldMultiNum, UI16 &foundationId );
static bool HC_ConvertToCustomFoundation( CSocket *sock, CItem *houseItem, CMultiObj *mMulti );
static bool IsCustomFoundationId( UI16 id );
static std::string HC_SerializeDesignTiles( const std::vector<HouseTileEntry> &tiles );
static bool HC_LoadSerializedDesignTiles( CMultiObj *mMulti, std::vector<HouseTileEntry> &tiles );
static void HC_SaveSerializedDesignTiles( CMultiObj *mMulti, const std::vector<HouseTileEntry> &tiles );
static bool HC_SerializedDesignStoresFoundationSteps( CMultiObj *mMulti );
static void HC_SetIntTag( CBaseObject *item, const char *tagName, SI32 value );
static UI32 HC_GetCommittedDesignRevision( CMultiObj *mMulti );
static UI32 HC_BumpCommittedDesignRevision( CMultiObj *mMulti );
static SI32 HC_GetCustomizationCost();
static SI32 HC_GetStoredHousePrice( CItem *houseItem, const std::vector<HouseTileEntry> &currentTiles );
static void HC_SetStoredHousePrice( CItem *houseItem, SI32 price );
static SI32 HC_CalculateStoredHousePrice( const std::vector<HouseTileEntry> &tiles );
static bool HC_ProcessCommitCost( CSocket *sock, CChar *chr, SI32 cost );
static bool HC_FindCustomHouseEjectLocation( CItem *houseItem, CMultiObj *mMulti, SI16 &ejectX, SI16 &ejectY, SI08 &ejectZ );
static bool HC_EjectCustomHouseContents( CChar *customizer, CItem *houseItem, CMultiObj *mMulti, bool includeCustomizer );
static void HC_RestoreRelocatedContents( CMultiObj *house, const HouseCustomSession &s );
static bool HC_CheckProtectedAddons( CMultiObj *house, const HouseCustomSession &s );
static void HC_DeleteLegacyCustomHouseItems( CMultiObj *mMulti );
static void HC_DeleteCustomHouseFixtures( CMultiObj *mMulti );
static void HC_RebuildCustomHouseFixtures( CChar *chr, CItem *houseItem, CMultiObj *mMulti, const std::vector<HouseTileEntry> &tiles );
static bool IsCustomHouseItem( CItem *i );
static bool IsCustomHouseFixture( CItem *i );
static bool IsCustomFoundationStepItem( CItem *i );
static bool IsCustomFoundationSignFixture( CItem *i );

void HC_InitializeFoundation( CChar *owner, CMultiObj *house, UI32 purchasePrice )
{
    if( !ValidateObject( owner ) || !ValidateObject( house ) ||
        cwmWorldState->ServerData()->ExpansionCoreShardEra() < ER_AOS )
        return;
    // Record the purchase price for all AoS houses, including pre-built houses.
    if( purchasePrice > 0 )
        HC_SetStoredHousePrice( house, static_cast<SI32>( purchasePrice ));
    if( !IsCustomFoundationId( house->GetId() ))
        return;
    HC_SetIntTag( house, "customFoundation", 1 );
    HC_EnsureFoundationStepItems( owner, house, house );
    HC_EnsureFoundationSignFixtures( owner, house, house );
}

bool HC_StartSession( CSocket *sock, SERIAL houseSerial )
{
    if( sock == nullptr || cwmWorldState->ServerData()->ExpansionCoreShardEra() < ER_AOS || sock->ClientVersionMajor() < 4 )
        return false;

    CChar *chr = sock->CurrcharObj();
    if( !ValidateObject( chr ) || chr->IsDead() || HC_GetSession( sock ) != nullptr )
        return false;

    CItem *houseItem = CalcItemObjFromSer( houseSerial );
    if( !ValidateObject( houseItem ))
        return false;


    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ) || mMulti->GetSerial() != houseSerial || mMulti->CanBeObjType( OT_BOAT ) ||
        mMulti->GetAosHouseRole( chr ) < 4 || chr->WorldNumber() != houseItem->WorldNumber() ||
        chr->GetInstanceId() != houseItem->GetInstanceId() || !ObjInRange( chr, houseItem, 24 ))
        return false;

    for( const auto &entry : g_houseCustomSessions )
    {
        if( entry.second.houseSerial == houseSerial )
            return false;
    }

    // Refuse conversion before modifying the house if the client component data is missing.
    for( const auto *file : { "walls.txt", "floors.txt", "roof.txt", "misc.txt", "teleprts.txt", "doors.txt", "stairs.txt", "suppinfo.txt" } )
    {
        std::ifstream input;
        std::string path;
        if( !HC_OpenComponentFile( file, input, path ))
        {
            sock->SysMessage( "Custom housing component data is unavailable." );
            return false;
        }
    }

    // Do not carry a pending spellcast into the design context.
    chr->StopSpell();
    if( !HC_ConvertToCustomFoundation( sock, houseItem, mMulti ))
        return false;
    HC_EnsureFoundationStepItems( chr, houseItem, mMulti );
    // Other Emus foundations have an established sign assembly which is
    // removed from the customizing client's view. UOX3 converts classic houses
    // during this same transition, so defer creating the new supports until the
    // session ends instead of briefly introducing world items here.

	HouseCustomSession s;
	s.houseSerial = houseSerial;
	s.revision = 1;
	s.clientLevel = 1;
	s.floor = 0;
	s.minX = 0;
	s.maxX = 0;
	s.minY = 0;
	s.maxY = 0;
	s.tiles.clear();
	s.baseTiles.clear();
	s.originalTiles.clear();
	s.backupTiles.clear();

	if( !HC_LoadFoundationTiles( sock, s ))
		return false;


	// Load already committed custom components into design tiles
	HC_LoadExistingCustomTiles( s, houseItem, mMulti );
	HC_RemoveCustomizerFootStairs( s, chr, houseItem, mMulti );

    s.originalTiles = s.tiles;
    s.backupTiles   = s.tiles;

    if( !HC_EjectCustomHouseContents( chr, houseItem, mMulti, false ))
    {
        HC_RestoreRelocatedContents( mMulti, s );
        sock->SysMessage( "Unable to pack the house furnishings. Customization was not started." );
        return false;
    }


    g_houseCustomSessions[ chr->GetSerial() ] = s;

    // Other Emus DesignContext.Add moves the customizer to the foundation
    // origin at the first editable plane and hides them from other players,
    // even when customization was started from outside the house.
    chr->SetVisible( VT_TEMPHIDDEN );
    chr->RemoveFromSight();
    chr->SetLocation( houseItem->GetX(), houseItem->GetY(),
        static_cast<SI08>( houseItem->GetZ() + FloorToDesignZ( 0 )),
        houseItem->WorldNumber(), houseItem->GetInstanceId() );
    chr->Teleport();

    return true;
}

bool HC_LoadFoundationTiles( CSocket* sock, HouseCustomSession& s )
{
    CItem* houseItem = CalcItemObjFromSer( s.houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj* mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ))
        return false;

    const UI16 multiNum = static_cast<UI16>( mMulti->GetId() - 0x4000 );

    if( !Map->MultiExists( multiNum ) )
        return false;

    const auto& structure = Map->SeekMulti( multiNum );

	SI16 width  = static_cast<SI16>( structure.maxX - structure.minX + 1 );
	SI16 height = static_cast<SI16>( structure.maxY - structure.minY + 1 );
	SI16 xCenter = static_cast<SI16>( -structure.minX );
	SI16 yCenter = static_cast<SI16>( -structure.minY );

	s.minX = static_cast<SI16>( structure.minX );
	s.maxX = static_cast<SI16>( structure.maxX );
	s.minY = static_cast<SI16>( structure.minY );
	s.maxY = static_cast<SI16>( structure.maxY );

	if( width < 2 || height < 3 )
		return false;

    UI08 fTypeVal = static_cast<UI08>( FT_Stone );
    TAGMAPOBJECT t = houseItem->GetTag( "foundationType" );
    if( t.m_ObjectType == TAGMAP_TYPE_INT )
        fTypeVal = static_cast<UI08>( t.m_IntValue );

    if( fTypeVal > static_cast<UI08>( FT_Stone ))
        fTypeVal = static_cast<UI08>( FT_Stone );

    HC_ApplyFoundationBaseTiles( static_cast<FoundationType>( fTypeVal ), width, height, xCenter, yCenter, DESIGN_FOUNDATION_Z, s.baseTiles );

    if( s.maxY < 127 )
        ++s.maxY;

    return ( !s.baseTiles.empty() );
}


void HC_EndSession( CSocket *sock )
{
    if( sock == nullptr )
        return;

    CChar *chr = sock->CurrcharObj();
    if( chr == nullptr )
        return;

    HouseCustomSession *s = HC_GetSession( sock );
    if( s != nullptr )
    {
        CItem *houseItem = CalcItemObjFromSer( s->houseSerial );
        if( ValidateObject( houseItem ))
        {
            CMultiObj *mMulti = FindMulti( houseItem );
            if( ValidateObject( mMulti ))
            {
                HC_RestoreRelocatedContents( mMulti, *s );
                HC_EnsureFoundationSignFixtures( chr, houseItem, mMulti );
            }
        }

        // Match Other Emus RevealingAction when the design context is removed.
        chr->ExposeToView();
        chr->Teleport();
    }

    g_houseCustomSessions.erase( chr->GetSerial() );
}

void HC_CancelSession( CSocket *sock )
{
    HouseCustomSession *s = HC_GetSession( sock );
    if( s == nullptr )
        return;

    HC_Revert( *s );
    HC_SyncSessionFixtures( sock, *s );
    HC_EjectSessionContents( sock, true );
    HC_EndSession( sock );
}

void HC_EjectSessionContents( CSocket *sock, bool includeCustomizer )
{
    HouseCustomSession *s = HC_GetSession( sock );
    if( s == nullptr )
        return;

    CItem *houseItem = CalcItemObjFromSer( s->houseSerial );
    CMultiObj *mMulti = ValidateObject( houseItem ) ? FindMulti( houseItem ) : nullptr;
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    HC_EjectCustomHouseContents( sock->CurrcharObj(), houseItem, mMulti, includeCustomizer );
}

HouseCustomSession *HC_GetSession( CSocket *sock )
{
    if( sock == nullptr )
        return nullptr;

    CChar *chr = sock->CurrcharObj();
    if( chr == nullptr )
        return nullptr;

    auto it = g_houseCustomSessions.find( chr->GetSerial() );
    if( it == g_houseCustomSessions.end() )
        return nullptr;

    return &(it->second);
}

bool HC_IsHouseCustomizationActive( SERIAL houseSerial )
{
    return std::any_of( g_houseCustomSessions.begin(), g_houseCustomSessions.end(), [houseSerial]( const auto &entry ){
        return entry.second.houseSerial == houseSerial;
    });
}

bool HC_IsSessionForHouse( CSocket *sock, SERIAL houseSerial )
{
    HouseCustomSession *s = HC_GetSession( sock );
    return ( s != nullptr && s->houseSerial == houseSerial );
}

bool HC_IsHiddenToCustomizer( CSocket *sock, CItem *item )
{
    if( sock == nullptr || !ValidateObject( item ))
        return false;

    HouseCustomSession *s = HC_GetSession( sock );
    if( s == nullptr )
        return false;

    CItem *houseItem = CalcItemObjFromSer( s->houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ))
        return false;

    const bool belongsToHouse = item == houseItem || item == mMulti || FindMulti( item ) == mMulti ||
        item->GetTempVar( CITV_MORE ) == s->houseSerial ||
        houseItem->GetTempVar( CITV_MORE ) == item->GetSerial() ||
        mMulti->GetTempVar( CITV_MORE ) == item->GetSerial();
    if( !belongsToHouse )
        return false;

    TAGMAPOBJECT fixtureTag = item->GetTag( "customhousefixture" );
    TAGMAPOBJECT signFixtureTag = item->GetTag( "customfoundationsignfixture" );
    return item->GetType() == IT_HOUSESIGN ||
        ( fixtureTag.m_ObjectType == TAGMAP_TYPE_INT && fixtureTag.m_IntValue == 1 ) ||
        ( signFixtureTag.m_ObjectType == TAGMAP_TYPE_INT && signFixtureTag.m_IntValue == 1 );
}

void HC_BumpRevision( HouseCustomSession &s )
{
    ++s.revision;
    if( s.revision == 0 )
        s.revision = 1;
}

static bool HC_CanPlaceDesignTile( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !Map->IsValidTile( id ))
        return false;

    if( x < s.minX || x > s.maxX || y < s.minY || y > s.maxY )
        return false;

    if( z < FloorToDesignZ( 0 ) || z > FloorToDesignZ( 3 ))
        return false;

    if( !HC_CanBuildAt( s, x, y, z ))
        return false;

    for( const auto &tile : s.tiles )
    {
        if( tile.id == id && tile.x == x && tile.y == y && tile.z == z )
            return false;
    }

    return true;
}

// Roof offsets are independent of normal wall/floor heights. Each editable
// level supports six offsets, from -3 through +12 in three-unit increments.
static bool HC_ValidRoofPosition( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z )
{
    if( x < s.minX || x > s.maxX || y < s.minY || y > s.maxY )
        return false;

    for( UI08 floor = 0; floor < MaxDesignLevels( &s ); ++floor )
    {
        const SI16 offsetZ = static_cast<SI16>( z ) - FloorToDesignZ( floor );
        if( offsetZ >= -3 && offsetZ <= 12 && offsetZ % 3 == 0 )
            return true;
    }
    return false;
}

static bool HC_InsertRoofTile( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !Map->IsValidTile( id ) || !HC_IsRoofComponentTile( id ) || !HC_ValidRoofPosition( s, x, y, z ))
        return false;

    const UI08 level = HC_DesignZToFloor( s, z );
    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( it->x == x && it->y == y && HC_DesignZToFloor( s, it->z ) == level && HC_IsRoofComponentTile( it->id ))
            it = s.tiles.erase( it );
        else
            ++it;
    }
    s.tiles.push_back( { id, x, y, z } );
    return true;
}

bool HC_CanPlaceTile( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !HC_IsPlaceableComponentTile( id ))
        return false;

    if( HC_IsRoofComponentTile( id ))
        return Map->IsValidTile( id ) && HC_ValidRoofPosition( s, x, y, z );

    const bool exteriorStepLocation = ( Map->IsValidTile( id ) && HC_IsExteriorStepLocation( s, x, y, z ));
    if( !HC_CanPlaceDesignTile( s, id, x, y, z ) && !exteriorStepLocation )
        return false;

    return HC_HasRequiredSupport( s, id, x, y, z );
}

bool HC_AddTile( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !HC_CanPlaceTile( s, id, x, y, z ))
        return false;

    if( HC_IsRoofComponentTile( id ))
        return HC_InsertRoofTile( s, id, x, y, z );

    HouseTileEntry e;
    e.id = id;
    e.x = x;
    e.y = y;
    e.z = z;

    // A new component replaces an existing component at the same cell and
    // design Z when both have the
    // same height category and roof category. This replaces wall-with-wall and
    // floor-with-floor while still allowing a wall to stand on a floor.
    const CTile &newTile = Map->SeekTile( id );
    const bool newHasHeight = ( newTile.Height() > 0 );
    const bool newIsRoof = newTile.CheckFlag( TF_ROOF );
    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( it->x == x && it->y == y && it->z == z )
        {
            const CTile &oldTile = Map->SeekTile( it->id );
            const bool oldHasHeight = ( oldTile.Height() > 0 );
            const bool oldIsRoof = HC_IsRoofComponentTile( it->id ) || oldTile.CheckFlag( TF_ROOF );
            if( oldHasHeight == newHasHeight && oldIsRoof == newIsRoof )
            {
                it = s.tiles.erase( it );
                continue;
            }
        }

        ++it;
    }

    s.tiles.push_back( e );
    return true;
}

static UI08 HC_DesignZToFloor( const HouseCustomSession &s, SI08 z )
{
    SI16 floor = ( static_cast<SI16>( z ) - 4 ) / 20;
    if( z < 4 )
        floor = 0;

    if( floor < 0 )
        return 0;

    if( floor > 3 )
        return 3;

    return static_cast<UI08>( floor );
}

bool HC_AddRoofTile( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 relativeZ, bool isGM )
{
    // RunUO permits GMs to test roof pieces before SE without unlocking
    // the expansion's components for normal players.
    if( ( !isGM && !HC_IsPlaceableComponentTile( id )) || s.floor >= MaxDesignLevels( &s ))
        return false;

    if( relativeZ < -3 || relativeZ > 12 || ( relativeZ % 3 ) != 0 )
        relativeZ = -3;

    const SI08 z = static_cast<SI08>( SessionDesignZ( &s ) + relativeZ );

    return HC_InsertRoofTile( s, id, x, y, z );
}

bool HC_AddStairs( HouseCustomSession &s, UI16 multiId, SI08 x, SI08 y, SI08 z )
{
    if( multiId >= 0x4000 )
        multiId = static_cast<UI16>( multiId - 0x4000 );

    HouseStairComponent interiorComponent;
    const bool interiorStairs = HC_FindStairComponent( multiId, interiorComponent );

    if( !Map->MultiExists( multiId ))
        return HC_AddComponentStairs( s, multiId, x, y, z );

    // Interior stair graphics are also listed in stairs.txt, which is used by
    // the exterior-step classifier. Do not let an interior multi be consumed
    // by the exterior placement path merely because its north/west footprint
    // happens to touch the front rows of the foundation.
    if( !interiorStairs && HC_AddExteriorStepMulti( s, multiId, x, y, DESIGN_FOUNDATION_Z ))
        return true;

    const auto& structure = Map->SeekMulti( multiId );
    std::vector<HouseTileEntry> pending;
    pending.reserve( structure.items.size() );
    bool hasExteriorStepTiles = false;
    bool touchesFrontStepRow = false;
    bool hasExteriorStepAnchor = false;

    for( const auto &multiItem : structure.items )
    {
        if( multiItem.tileId == INVALIDID || multiItem.tileId == 1 )
            continue;

        SI16 rx = static_cast<SI16>( x + multiItem.offsetX );
        SI16 ry = static_cast<SI16>( y + multiItem.offsetY );
        SI16 rz = static_cast<SI16>( z + multiItem.altitude );

        if( rx < -128 || rx > 127 || ry < -128 || ry > 127 || rz < -128 || rz > 127 )
            return false;

        HouseTileEntry e;
        e.id = multiItem.tileId;
        e.x = static_cast<SI08>( rx );
        e.y = static_cast<SI08>( ry );
        e.z = static_cast<SI08>( rz );

        if( !interiorStairs && !HC_IsPlaceableComponentTile( e.id ) && !HC_IsKnownExteriorStepTile( e.id ))
            return false;
        const bool exteriorStepLocation = !interiorStairs && Map->IsValidTile( e.id ) && HC_IsExteriorStepLocation( s, e.x, e.y, e.z );
        const bool exteriorStepTile = exteriorStepLocation && HC_IsExteriorStepTile( e.id );
        if( interiorStairs )
        {
            // Other Emus Designer_AddStairs inserts the verified multi entries
            // directly. Its MultiComponentList handles the directional
            // offsets; it does not reject the whole north/west multi through
            // the normal single-component placement preflight.
            if( !Map->IsValidTile( e.id ) || e.x < s.minX || e.x > s.maxX ||
                e.y < s.minY || e.y > s.maxY || e.z < FloorToDesignZ( 0 ) || e.z > FloorToDesignZ( 3 ))
            {
                continue;
            }
        }
        else if( !HC_CanPlaceDesignTile( s, e.id, e.x, e.y, e.z ) && !exteriorStepLocation )
        {
            return false;
        }

        if( exteriorStepLocation )
        {
            hasExteriorStepTiles = true;
            if( e.y == s.maxY )
                touchesFrontStepRow = true;
            if( exteriorStepTile )
                hasExteriorStepAnchor = true;
        }

        pending.push_back( e );
    }

    if( pending.empty() || ( hasExteriorStepTiles && ( !touchesFrontStepRow || !hasExteriorStepAnchor )))
        return false;

    if( hasExteriorStepTiles )
    {
        for( auto it = s.tiles.begin(); it != s.tiles.end(); )
        {
            if( HC_CanPlaceExteriorStepTile( s, it->id, it->x, it->y, it->z ))
                it = s.tiles.erase( it );
            else
                ++it;
        }
    }

    for( const auto &tile : pending )
    {
        HC_RemoveAtXYZ( s, tile.x, tile.y, tile.z );
        s.tiles.push_back( tile );
    }

    return !pending.empty();
}

bool HC_RemoveTile( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    for( auto it = s.tiles.begin(); it != s.tiles.end(); ++it )
    {
        if( it->id == id && it->x == x && it->y == y && it->z == z )
        {
            s.tiles.erase( it );

            return true;
        }
    }
    return false;
}

bool HC_DeleteComponent( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    // Teleporter delete packets commonly report Z as zero instead of their
    // design-plane Z. Match them by graphic/position on the active floor and
    // keep them out of the generic stair deletion path, which can otherwise
    // consume the supporting floor component at the same coordinates.
    if( HC_IsTeleporterComponentTile( id ))
    {
        for( auto it = s.tiles.begin(); it != s.tiles.end(); ++it )
        {
            if( it->id == id && it->x == x && it->y == y &&
                HC_IsTeleporterComponentTile( it->id ) && HC_DesignZToFloor( s, it->z ) == s.floor )
            {
                s.tiles.erase( it );
                return true;
            }
        }

        return false;
    }

    bool removed = HC_DeleteStairs( s, id, x, y, z );

    if( !removed )
        removed = HC_RemoveTile( s, id, x, y, z );

    return removed;
}

bool HC_DeleteRoofTile( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !HC_IsRoofComponentTile( id ))
        return false;

    // The normal delete packet uses the component's absolute design Z. Match
    // that first, before falling back to clients that send a relative offset.
    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( it->id == id && it->x == x && it->y == y && it->z == z )
        {
            it = s.tiles.erase( it );
            return true;
        }
        else
        {
            ++it;
        }
    }

    if( z >= -3 && z <= 12 && z % 3 == 0 )
    {
        const SI08 absoluteZ = static_cast<SI08>( SessionDesignZ( &s ) + z );
        for( auto it = s.tiles.begin(); it != s.tiles.end(); ++it )
        {
            if( it->id == id && it->x == x && it->y == y && it->z == absoluteZ )
            {
                s.tiles.erase( it );
                return true;
            }
        }
    }

    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( it->id == id && it->x == x && it->y == y && HC_DesignZToFloor( s, it->z ) == s.floor && HC_IsRoofComponentTile( it->id ))
        {
            it = s.tiles.erase( it );
            return true;
        }
        else
        {
            ++it;
        }
    }

    return false;
}

bool HC_DeleteFixtureAt( CSocket *sock, const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    CItem *houseItem = CalcItemObjFromSer( s.houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ))
        return false;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return false;

    const SI16 worldX = static_cast<SI16>( houseItem->GetX() + x );
    const SI16 worldY = static_cast<SI16>( houseItem->GetY() + y );
    const SI08 worldZ = static_cast<SI08>( houseItem->GetZ() + z );
    const bool matchId = HC_IsFixtureComponentTile( id );

    std::vector<CItem*> toDelete;
    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ) || !IsCustomHouseFixture( it ))
            continue;

        if( it->GetX() != worldX || it->GetY() != worldY || it->GetZ() != worldZ )
            continue;

        if( !matchId || it->GetId() == id )
            toDelete.push_back( it );
    }

    for( auto it : toDelete )
    {
        if( ValidateObject( it ))
        {
            it->RemoveFromSight( sock );
            it->Delete();
        }
    }

    return !toDelete.empty();
}

static bool IsCustomFoundationId( UI16 id )
{
    return ( id >= 0x53EC && id <= 0x547B );
}

static UI16 HC_GetFoundationIdForSize( SI16 width, SI16 height )
{
    if( width < 7 ) width = 7;
    if( height < 7 ) height = 7;
    if( width > 18 ) width = 18;
    if( height > 18 ) height = 18;

    const UI16 multiId = static_cast<UI16>( 0x13EC + (( width - 7 ) * 12 ) + ( height - 7 ));
    return static_cast<UI16>( 0x4000 + multiId );
}

static bool HC_GetClassicHouseConvertFoundationId( UI16 oldMultiNum, UI16 &foundationId )
{
    UI16 foundationMultiNum = 0;

    switch( oldMultiNum )
    {
        case 0x0064: // Small stone and plaster house
        case 0x0066: // Small fieldstone house
        case 0x0068: // Small brick house
        case 0x006A: // Small wood house
        case 0x006C: // Small wood and plaster house
        case 0x006E: // Thatched-roof cottage
        case 0x00A0: // Small stone shop
        case 0x00A2: // Small marble shop
            foundationMultiNum = 0x13EC; // Two-story foundation, 7x7
            break;
        case 0x0074: // Brick/guild house
            foundationMultiNum = 0x1447; // Three-story foundation, 14x14
            break;
        case 0x007A: // Tower
            foundationMultiNum = 0x145F; // Three-story foundation, 16x14
            break;
        case 0x008C: // Large patio house
        case 0x0096: // Large marble patio house
            foundationMultiNum = 0x1453; // Three-story foundation, 15x14
            break;
        case 0x0098: // Small tower
            foundationMultiNum = 0x13F8; // Two-story foundation, 8x7
            break;
        case 0x009A: // Log cabin
            foundationMultiNum = 0x13FE; // Two-story foundation, 8x13
            break;
        case 0x009C: // Sandstone patio
            foundationMultiNum = 0x1429; // Two-story foundation, 12x8
            break;
        case 0x009E: // Two-story villa
            foundationMultiNum = 0x1420; // Two-story foundation, 11x11
            break;
        default:
            return false;
    }

    foundationId = static_cast<UI16>( 0x4000 + foundationMultiNum );
    return true;
}

static bool HC_ConvertToCustomFoundation( CSocket *sock, CItem *houseItem, CMultiObj *mMulti )
{
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return false;

    if( IsCustomFoundationId( mMulti->GetId() ))
    {
        TAGMAPOBJECT originalTag = mMulti->GetTag( "customFoundationOriginalId" );
        if( originalTag.m_ObjectType == TAGMAP_TYPE_INT )
        {
            const UI16 originalId = static_cast<UI16>( originalTag.m_IntValue );
            if( originalId >= 0x4000 && !IsCustomFoundationId( originalId ))
            {
                const UI16 originalMultiNum = static_cast<UI16>( originalId - 0x4000 );
                if( Map->MultiExists( originalMultiNum ))
                {
                    UI16 correctedFoundationId = 0;
                    if( !HC_GetClassicHouseConvertFoundationId( originalMultiNum, correctedFoundationId ))
                    {
                        const auto& originalStructure = Map->SeekMulti( originalMultiNum );
                        const SI16 originalWidth = static_cast<SI16>( originalStructure.maxX - originalStructure.minX + 1 );
                        const SI16 originalHeight = static_cast<SI16>( originalStructure.maxY - originalStructure.minY + 1 );
                        correctedFoundationId = HC_GetFoundationIdForSize( originalWidth, originalHeight );
                    }

                    const UI16 correctedFoundationMultiNum = static_cast<UI16>( correctedFoundationId - 0x4000 );

                    if( correctedFoundationId != mMulti->GetId() && Map->MultiExists( correctedFoundationMultiNum ))
                    {
                        mMulti->SetId( correctedFoundationId );
                        mMulti->SetAosMaxStorage( 0xFFFF );
                        mMulti->SetAosMaxLockdowns( 0xFFFF );
                        mMulti->ShouldSave( true );
                        mMulti->Update( sock );
                    }
                }
            }
        }

        return true;
    }

    const UI16 oldMultiNum = static_cast<UI16>( mMulti->GetId() - 0x4000 );
    if( !Map->MultiExists( oldMultiNum ))
        return false;

    UI16 foundationId = 0;
    if( !HC_GetClassicHouseConvertFoundationId( oldMultiNum, foundationId ))
    {
        const auto& structure = Map->SeekMulti( oldMultiNum );
        const SI16 width = static_cast<SI16>( structure.maxX - structure.minX + 1 );
        const SI16 height = static_cast<SI16>( structure.maxY - structure.minY + 1 );
        foundationId = HC_GetFoundationIdForSize( width, height );
    }

    const UI16 foundationMultiNum = static_cast<UI16>( foundationId - 0x4000 );

    if( !Map->MultiExists( foundationMultiNum ))
        return false;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        std::vector<CItem*> toDelete;
        for( const auto &obj : itemList->collection() )
        {
            CItem *it = static_cast<CItem*>( obj );
            if( !ValidateObject( it ))
                continue;

            const ItemTypes type = it->GetType();
            if( type == IT_DOOR || type == IT_LOCKEDDOOR || IsCustomHouseItem( it ) || IsCustomFoundationStepItem( it ) || IsCustomFoundationSignFixture( it ))
                toDelete.push_back( it );
        }

        for( auto it : toDelete )
        {
            if( ValidateObject( it ))
                it->Delete();
        }
    }

    TAGMAPOBJECT convertedTag;
    convertedTag.m_Destroy = false;
    convertedTag.m_IntValue = mMulti->GetId();
    convertedTag.m_ObjectType = TAGMAP_TYPE_INT;
    convertedTag.m_StringValue = "";
    mMulti->SetTag( "customFoundationOriginalId", convertedTag );

    mMulti->SetId( foundationId );
    mMulti->SetAosMaxStorage( 0xFFFF );
    mMulti->SetAosMaxLockdowns( 0xFFFF );
    mMulti->ShouldSave( true );
    mMulti->Update( sock );
    return true;
}

static bool IsCustomHouseItem( CItem *i )
{
    if( !ValidateObject( i ))
        return false;

    TAGMAPOBJECT t = i->GetTag( "customhouse" );
    if( t.m_ObjectType == TAGMAP_TYPE_INT && t.m_IntValue == 1 )
        return true;

    return false;
}

static bool IsCustomHouseFixture( CItem *i )
{
    if( !ValidateObject( i ))
        return false;

    TAGMAPOBJECT t = i->GetTag( "customhousefixture" );
    return ( t.m_ObjectType == TAGMAP_TYPE_INT && t.m_IntValue == 1 );
}

static std::string HC_SerializeDesignTiles( const std::vector<HouseTileEntry> &tiles )
{
    std::ostringstream stream;

    bool first = true;
    for( const auto &tile : tiles )
    {
        if( !first )
            stream << ';';

        stream << tile.id << ','
               << static_cast<SI16>( tile.x ) << ','
               << static_cast<SI16>( tile.y ) << ','
               << static_cast<SI16>( tile.z );
        first = false;
    }

    return stream.str();
}

static bool HC_LoadSerializedDesignTiles( CMultiObj *mMulti, std::vector<HouseTileEntry> &tiles )
{
    tiles.clear();

    if( !ValidateObject( mMulti ))
        return false;

    TAGMAPOBJECT designTag = mMulti->GetTag( CUSTOM_HOUSE_DESIGN_TAG );
    if( designTag.m_ObjectType != TAGMAP_TYPE_STRING || designTag.m_StringValue.empty() )
        return false;

    if( designTag.m_StringValue == CUSTOM_HOUSE_EMPTY_DESIGN_TAG_VALUE )
        return true;

    std::stringstream stream( designTag.m_StringValue );
    std::string part;
    while( std::getline( stream, part, ';' ))
    {
        if( part.empty() )
            continue;

        std::stringstream entryStream( part );
        std::string field;
        SI32 values[4] = { 0, 0, 0, 0 };
        UI08 index = 0;

        while( index < 4 && std::getline( entryStream, field, ',' ))
        {
            try
            {
                values[index] = std::stoi( field );
            }
            catch( ... )
            {
                index = 0;
                break;
            }

            ++index;
        }

        if( index != 4 )
            continue;

        if( values[0] < 0 || values[0] > 0xFFFF ||
            values[1] < -128 || values[1] > 127 ||
            values[2] < -128 || values[2] > 127 ||
            values[3] < -128 || values[3] > 127 )
        {
            continue;
        }

        HouseTileEntry tile;
        tile.id = static_cast<UI16>( values[0] );
        tile.x = static_cast<SI08>( values[1] );
        tile.y = static_cast<SI08>( values[2] );
        tile.z = static_cast<SI08>( values[3] );
        tiles.push_back( tile );
    }

    return true;
}

static void HC_SaveSerializedDesignTiles( CMultiObj *mMulti, const std::vector<HouseTileEntry> &tiles )
{
    if( !ValidateObject( mMulti ))
        return;

    TAGMAPOBJECT designTag;
    designTag.m_ObjectType = TAGMAP_TYPE_STRING;
    designTag.m_IntValue = 0;
    designTag.m_Destroy = false;
    designTag.m_StringValue = tiles.empty() ? CUSTOM_HOUSE_EMPTY_DESIGN_TAG_VALUE : HC_SerializeDesignTiles( tiles );

    mMulti->SetTag( CUSTOM_HOUSE_DESIGN_TAG, designTag );
    HC_SetIntTag( mMulti, CUSTOM_HOUSE_DESIGN_STEPS_TAG, 1 );
    mMulti->ShouldSave( true );
}

static bool HC_SerializedDesignStoresFoundationSteps( CMultiObj *mMulti )
{
    if( !ValidateObject( mMulti ))
        return false;

    TAGMAPOBJECT tag = mMulti->GetTag( CUSTOM_HOUSE_DESIGN_STEPS_TAG );
    return ( tag.m_ObjectType == TAGMAP_TYPE_INT && tag.m_IntValue != 0 );
}

static UI32 HC_GetCommittedDesignRevision( CMultiObj *mMulti )
{
    if( !ValidateObject( mMulti ))
        return 1;

    TAGMAPOBJECT revisionTag = mMulti->GetTag( CUSTOM_HOUSE_REVISION_TAG );
    if( revisionTag.m_ObjectType == TAGMAP_TYPE_INT && revisionTag.m_IntValue > 0 )
        return static_cast<UI32>( revisionTag.m_IntValue );

    return 1;
}

static UI32 HC_BumpCommittedDesignRevision( CMultiObj *mMulti )
{
    if( !ValidateObject( mMulti ))
        return 1;

    UI32 revision = HC_GetCommittedDesignRevision( mMulti ) + 1;
    if( revision == 0 )
        revision = 1;

    TAGMAPOBJECT revisionTag;
    revisionTag.m_ObjectType = TAGMAP_TYPE_INT;
    revisionTag.m_IntValue = static_cast<SI32>( revision );
    revisionTag.m_Destroy = false;
    revisionTag.m_StringValue = "";
    mMulti->SetTag( CUSTOM_HOUSE_REVISION_TAG, revisionTag );
    mMulti->ShouldSave( true );

    return revision;
}

static void HC_DeleteLegacyCustomHouseItems( CMultiObj *mMulti )
{
    if( !ValidateObject( mMulti ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return;

    std::vector<CItem*> toDelete;
    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ) || !IsCustomHouseItem( it ))
            continue;

        toDelete.push_back( it );
    }

    for( auto it : toDelete )
    {
        if( ValidateObject( it ))
            it->Delete();
    }
}

static void HC_DeleteCustomHouseFixtures( CMultiObj *mMulti )
{
    if( !ValidateObject( mMulti ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return;

    std::vector<CItem*> toDelete;
    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ) || !IsCustomHouseFixture( it ))
            continue;

        toDelete.push_back( it );
    }

    for( auto it : toDelete )
    {
        if( ValidateObject( it ))
            it->Delete();
    }
}

void HC_HideCustomHouseFixtures( CSocket *sock, CMultiObj *mMulti )
{
    if( sock == nullptr || !ValidateObject( mMulti ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return;

    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ) || ( !IsCustomHouseFixture( it ) && !IsCustomFoundationSignFixture( it ) && it->GetType() != IT_HOUSESIGN ))
            continue;

        it->RemoveFromSight( sock );
    }
}

static void HC_SetIntTag( CBaseObject *item, const char *tagName, SI32 value )
{
    if( !ValidateObject( item ) || tagName == nullptr )
        return;

    TAGMAPOBJECT tagObject;
    tagObject.m_ObjectType = TAGMAP_TYPE_INT;
    tagObject.m_IntValue = value;
    tagObject.m_Destroy = false;
    tagObject.m_StringValue = "";
    item->SetTag( tagName, tagObject );
}

static void HC_SetStringTag( CItem *item, const char *tagName, const std::string &value )
{
    if( !ValidateObject( item ) || tagName == nullptr )
        return;

    TAGMAPOBJECT tagObject;
    tagObject.m_ObjectType = TAGMAP_TYPE_STRING;
    tagObject.m_IntValue = static_cast<SI32>( value.size() );
    tagObject.m_Destroy = false;
    tagObject.m_StringValue = value;
    item->SetTag( tagName, tagObject );
}

static SI32 HC_GetCustomizationCost()
{
    if( cwmWorldState != nullptr && cwmWorldState->ServerData()->ExpansionCoreShardEra() >= ER_AOS )
        return 0;

    return CUSTOM_HOUSE_PRE_AOS_CUSTOMIZATION_COST;
}

static SI32 HC_CalculateStoredHousePrice( const std::vector<HouseTileEntry> &tiles )
{
    return static_cast<SI32>( tiles.size() ) * CUSTOM_HOUSE_COMPONENT_COST;
}

static SI32 HC_GetStoredHousePrice( CItem *houseItem, const std::vector<HouseTileEntry> &currentTiles )
{
    if( !ValidateObject( houseItem ))
        return HC_CalculateStoredHousePrice( currentTiles );

    TAGMAPOBJECT initializedTag = houseItem->GetTag( CUSTOM_HOUSE_PRICE_INITIALIZED_TAG );
    if( initializedTag.m_ObjectType == TAGMAP_TYPE_INT && initializedTag.m_IntValue != 0 )
    {
        TAGMAPOBJECT priceTag = houseItem->GetTag( CUSTOM_HOUSE_PRICE_TAG );
        if( priceTag.m_ObjectType == TAGMAP_TYPE_INT && priceTag.m_IntValue >= 0 )
            return priceTag.m_IntValue;
    }

    return HC_CalculateStoredHousePrice( currentTiles );
}

static void HC_SetStoredHousePrice( CItem *houseItem, SI32 price )
{
    if( price < 0 )
        price = 0;

    HC_SetIntTag( houseItem, CUSTOM_HOUSE_PRICE_TAG, price );
    HC_SetIntTag( houseItem, CUSTOM_HOUSE_PRICE_INITIALIZED_TAG, 1 );
}

SI32 HC_GetCommitCost( CItem *houseItem, const HouseCustomSession &s )
{
    const SI32 componentDelta = static_cast<SI32>( s.tiles.size() ) - static_cast<SI32>( s.originalTiles.size() );
    return HC_GetCustomizationCost() + ( componentDelta * CUSTOM_HOUSE_COMPONENT_COST );
}

bool HC_RequestCommitConfirm( CSocket *sock )
{
    if( sock == nullptr || cwmWorldState->ServerData()->ExpansionCoreShardEra() < ER_AOS )
        return false;

    CChar *chr = sock->CurrcharObj();
    if( !ValidateObject( chr ))
        return false;

    HouseCustomSession *s = HC_GetSession( sock );
    if( s == nullptr )
        return false;

    CItem *houseItem = CalcItemObjFromSer( s->houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ) || mMulti->GetAosHouseRole( chr ) < 4)
        return false;

    HC_SanitizeDesignTiles( *s );
    if( !HC_CheckProtectedAddons( mMulti, *s ))
    {
        sock->SysMessage( "This design would obstruct an add-on that cannot be safely redeeded. Restore its location or cancel and remove the add-on first." );
        return false;
    }

    const SI32 oldPrice = HC_GetStoredHousePrice( houseItem, s->originalTiles );
    const SI32 commitCost = HC_GetCommitCost( houseItem, *s );
    const SI32 newPrice = std::max<SI32>( 0, oldPrice + commitCost - HC_GetCustomizationCost() );
    const UI32 bankBalance = GetBankCount( chr, CUSTOM_HOUSE_GOLD_ID );

    cScript *confirmScript = JSMapping->GetScript( CUSTOM_HOUSE_COMMIT_CONFIRM_SCRIPT );
    if( confirmScript == nullptr )
    {
        sock->SysMessage( "Unable to open the custom house confirmation gump." );
        return false;
    }

    return confirmScript->OnCustomHouseCommitConfirm( sock, chr, houseItem, oldPrice, newPrice, commitCost, bankBalance, chr->IsGM() );
}

bool HC_DepositGoldToBank( CSocket *sock, CChar *chr, UI32 amount )
{
    if( amount == 0 )
        return true;

    if( sock == nullptr || !ValidateObject( chr ))
        return false;

    CItem *bankBox = chr->GetItemAtLayer( IL_BANKBOX );
    if( !ValidateObject( bankBox ))
        return false;

    UI32 remaining = amount;
    while( remaining > 0 )
    {
        const UI16 pileAmount = static_cast<UI16>( std::min<UI32>( remaining, MAX_STACK ));
        CItem *goldPile = Items->CreateScriptItem( nullptr, chr, "0x0EED", pileAmount, OT_ITEM, false );
        if( !ValidateObject( goldPile ))
            return false;

        goldPile->SetCont( bankBox );
        HandleAutoStack( goldPile, bankBox, nullptr, nullptr );
        remaining -= pileAmount;
    }

    sock->SysMessage( oldstrutil::format( "%u gold has been deposited into your bank box.", amount ));
    return true;
}

static bool HC_ProcessCommitCost( CSocket *sock, CChar *chr, SI32 cost )
{
    if( sock == nullptr || !ValidateObject( chr ))
        return false;

    if( chr->IsGM() )
    {
        if( cost > 0 )
            sock->SysMessage( oldstrutil::format( "%i gold would have been withdrawn from your bank box, but GMs customize houses for free.", cost ));
        else if( cost < 0 )
            sock->SysMessage( oldstrutil::format( "%i gold would have been deposited into your bank box, but GMs customize houses for free.", -cost ));

        return true;
    }

    if( cost > 0 )
    {
        if( GetBankCount( chr, CUSTOM_HOUSE_GOLD_ID ) < static_cast<UI32>( cost ))
        {
            sock->SysMessage( "You do not have enough gold in your bank box to commit this house design." );
            return false;
        }

        DeleteBankItem( chr, static_cast<UI32>( cost ), CUSTOM_HOUSE_GOLD_ID );
        sock->SysMessage( oldstrutil::format( "%i gold has been withdrawn from your bank box.", cost ));
    }
    else if( cost < 0 )
    {
        if( !HC_DepositGoldToBank( sock, chr, static_cast<UI32>( -cost )))
        {
            sock->SysMessage( "Unable to deposit the house design refund into your bank box." );
            return false;
        }
    }

    return true;
}

static bool HC_FindCustomHouseEjectLocation( CItem *houseItem, CMultiObj *mMulti, SI16 &ejectX, SI16 &ejectY, SI08 &ejectZ )
{
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return false;

    SI16 multiX1 = 0;
    SI16 multiY1 = 0;
    SI16 multiX2 = 0;
    SI16 multiY2 = 0;
    Map->MultiArea( mMulti, multiX1, multiY1, multiX2, multiY2 );

    const UI08 worldNumber = houseItem->WorldNumber();
    const UI16 instanceId = houseItem->GetInstanceId();
    const SI16 preferredX = ( mMulti->GetBanX() == 0 && mMulti->GetBanY() == 0 ) ? multiX2 : mMulti->GetBanX();
    const SI16 preferredY = ( mMulti->GetBanX() == 0 && mMulti->GetBanY() == 0 ) ? multiY2 : mMulti->GetBanY();

    auto tryLocation = [&]( SI16 x, SI16 y ) -> bool
    {
        if( x >= multiX1 && x <= multiX2 && y >= multiY1 && y <= multiY2 )
            return false;

        SI08 z = Map->Height( x, y, houseItem->GetZ(), worldNumber, instanceId );
        if( !Map->ValidSpawnLocation( x, y, z, worldNumber, instanceId, true ))
            return false;

        if( FindMulti( x, y, z, worldNumber, instanceId ) != nullptr )
            return false;

        ejectX = x;
        ejectY = y;
        ejectZ = z;
        return true;
    };

    if( tryLocation( preferredX, preferredY ))
        return true;

    for( SI16 ring = 1; ring <= 6; ++ring )
    {
        std::vector<std::pair<SI16, SI16>> candidates;

        for( SI16 x = static_cast<SI16>( multiX1 - ring ); x <= static_cast<SI16>( multiX2 + ring ); ++x )
        {
            candidates.push_back({ x, static_cast<SI16>( multiY1 - ring ) });
            candidates.push_back({ x, static_cast<SI16>( multiY2 + ring ) });
        }

        for( SI16 y = static_cast<SI16>( multiY1 - ring + 1 ); y <= static_cast<SI16>( multiY2 + ring - 1 ); ++y )
        {
            candidates.push_back({ static_cast<SI16>( multiX1 - ring ), y });
            candidates.push_back({ static_cast<SI16>( multiX2 + ring ), y });
        }

        std::sort( candidates.begin(), candidates.end(), [preferredX, preferredY]( const auto &a, const auto &b )
        {
            const SI32 aDist = std::abs( static_cast<SI32>( a.first ) - preferredX ) + std::abs( static_cast<SI32>( a.second ) - preferredY );
            const SI32 bDist = std::abs( static_cast<SI32>( b.first ) - preferredX ) + std::abs( static_cast<SI32>( b.second ) - preferredY );
            return aDist < bDist;
        });

        for( const auto &candidate : candidates )
        {
            if( tryLocation( candidate.first, candidate.second ))
                return true;
        }
    }

    ejectX = preferredX;
    ejectY = preferredY;
    ejectZ = houseItem->GetZ();
    return false;
}


// Saved relative coordinates make packed objects recoverable without retaining raw pointers.
static void HC_RecordRelocation( CBaseObject *obj, CMultiObj *house )
{
    HC_SetIntTag( obj, "AosRelocationHouse", static_cast<SI32>( house->GetSerial() ));
    HC_SetIntTag( obj, "AosRelocationX", obj->GetX() - house->GetX() );
    HC_SetIntTag( obj, "AosRelocationY", obj->GetY() - house->GetY() );
    HC_SetIntTag( obj, "AosRelocationZ", obj->GetZ() - house->GetZ() );
    HC_SetIntTag( obj, "AosRelocationVisible", obj->GetVisible() );
}

static bool HC_IsRelocated( CBaseObject *obj, CMultiObj *house )
{
    return static_cast<SERIAL>( obj->GetTag( "AosRelocationHouse" ).m_IntValue ) == house->GetSerial();
}

static void HC_ClearRelocation( CBaseObject *obj )
{
    TAGMAPOBJECT tag{};
    tag.m_Destroy = true;
    for( const auto *name : { "AosRelocationHouse", "AosRelocationX", "AosRelocationY", "AosRelocationZ",
        "AosRelocationVisible", "AosRelocationMovable", "AosRelocationKind", "AosRelocationFrozen", "AosRelocationPending" } )
        obj->SetTag( name, tag );
}

// Compare only the occupied vertical band; changes on another story must not displace furniture.
static bool HC_UnchangedLocation( const HouseCustomSession &s, SI32 x, SI32 y, SI32 z, SI32 height )
{
    if( x < s.minX || x > s.maxX || y < s.minY || y >= s.maxY )
        return false;
    const SI32 bottom = z >= FloorToDesignZ( 0 ) ? FloorToDesignZ( 0 ) + (( z - FloorToDesignZ( 0 )) / 20 ) * 20 : z;
    auto column = [&]( const std::vector<HouseTileEntry> &tiles )
    {
        std::vector<std::pair<UI16, SI08>> result;
        for( const auto &tile : tiles )
            if( tile.x == x && tile.y == y && tile.z < z + std::max<SI32>( 1, height ) &&
                tile.z + std::max<SI32>( 1, Map->SeekTile( tile.id ).Height() ) > bottom )
                result.emplace_back( tile.id, tile.z );
        std::sort( result.begin(), result.end() );
        return result;
    };
    return column( s.originalTiles ) == column( s.tiles );
}

static bool HC_RelocationFits( const HouseCustomSession &s, SI32 x, SI32 y, SI32 z, SI32 height, bool allowUnchanged = true )
{
    if( x < s.minX || x > s.maxX || y < s.minY || y >= s.maxY )
        return false;
    const bool unchanged = allowUnchanged && HC_UnchangedLocation( s, x, y, z, height );
    const SI32 floor = z >= FloorToDesignZ( 0 ) ? FloorToDesignZ( 0 ) + (( z - FloorToDesignZ( 0 )) / 20 ) * 20 : z;
    bool supported = false;
    auto check = [&]( const std::vector<HouseTileEntry> &tiles )
    {
        for( const auto &tile : tiles )
        {
            if( tile.x != x || tile.y != y ) continue;
            const auto &info = Map->SeekTile( tile.id );
            if(( tile.id == CUSTOM_FOUNDATION_DIRT_ID || HC_IsFloorComponentTile( tile.id )) && ( tile.z == z || ( unchanged && tile.z == floor )))
                supported = true;
            else if( info.CheckFlag( TF_SURFACE ) && tile.z + info.Height() == z )
                supported = true;
            else if( !unchanged && tile.z < z + std::max<SI32>( 1, height ) && tile.z + std::max<SI32>( 1, info.Height() ) > z &&
                ( info.CheckFlag( TF_BLOCKING ) || info.CheckFlag( TF_WALL ) || HC_IsDoorComponentTile( tile.id )))
                return false;
        }
        return true;
    };
    return check( s.baseTiles ) && check( s.tiles ) && supported;
}

static bool HC_ItemLocationFits( const HouseCustomSession &s, CItem *item )
{
    return HC_RelocationFits( s, item->GetTag( "AosRelocationX" ).m_IntValue,
        item->GetTag( "AosRelocationY" ).m_IntValue, item->GetTag( "AosRelocationZ" ).m_IntValue,
        Map->SeekTile( item->GetId() ).Height() );
}

static bool HC_IsProtectedAddon( CItem *item )
{
    return item->GetType() == IT_HOUSEADDON || item->GetType() == IT_TRASHCONT ||
        item->GetTag( "addon" ).m_IntValue != 0 || item->GetTag( "HolidayAddon" ).m_IntValue != 0 ||
        item->GetTag( "deed" ).m_ObjectType == TAGMAP_TYPE_STRING;
}

static bool HC_IsStandardAddonParent( CItem *item )
{
    auto deed = item->GetTag( "deed" );
    return deed.m_ObjectType == TAGMAP_TYPE_STRING && !deed.m_StringValue.empty() &&
        item->GetVisible() == VT_PERMHIDDEN && item->GetCont() == nullptr &&
        item->GetTag( "AosRelocationVisible" ).m_IntValue == VT_PERMHIDDEN;
}

static bool HC_AddonHasContents( CMultiObj *house, CItem *parent )
{
    if( GetTotalItemCount( parent ) != 0 ) return true;
    for( auto component : house->GetItemsInMultiList()->collection() )
        if( ValidateObject( component ) && component != parent && HC_IsProtectedAddon( component ) &&
            ( component->GetTempVar( CITV_MORE ) == parent->GetSerial() ||
                static_cast<SERIAL>( component->GetTag( "VetDecorationParent" ).m_IntValue ) == parent->GetSerial() ) && GetTotalItemCount( component ) != 0 )
            return true;
    return false;
}

static CItem *HC_VetDecorationParent( CItem *item, CMultiObj *house )
{
    if( item->GetTag( "VetDecorationPlaced" ).m_IntValue == 0 ) return nullptr;
    const auto serial = item->GetTag( "VetDecorationParent" ).m_IntValue;
    auto parent = serial ? CalcItemObjFromSer( static_cast<SERIAL>( serial )) : item;
    return ValidateObject( parent ) && HC_IsRelocated( parent, house ) &&
        parent->GetTag( "VetDecorationPlaced" ).m_IntValue != 0 &&
        parent->GetTag( "VetDecorationParent" ).m_IntValue == 0 ? parent : nullptr;
}

static bool HC_ProtectedAddonFits( const HouseCustomSession &s, CItem *item, CMultiObj *house )
{
    if( !HC_ItemLocationFits( s, item )) return false;
    auto parent = HC_VetDecorationParent( item, house );
    if( !ValidateObject( parent ) || parent->GetTag( "vetDecorationWall" ).m_IntValue == 0 ) return true;
    const auto choice = parent->GetTag( "VetDecorationChoice" ).m_IntValue;
    // A wall decoration needs its adjacent supporting wall, including every linked piece.
    return HC_UnchangedLocation( s, item->GetTag( "AosRelocationX" ).m_IntValue - ( choice % 2 == 0 ? 0 : 1 ),
        item->GetTag( "AosRelocationY" ).m_IntValue - ( choice % 2 == 0 ? 1 : 0 ),
        item->GetTag( "AosRelocationZ" ).m_IntValue, 16 );
}

static bool HC_CheckProtectedAddons( CMultiObj *house, const HouseCustomSession &s )
{
    if( !house->UsesAosStorage() ) return true;
    for( auto item : house->GetItemsInMultiList()->collection() )
    {
        if( !ValidateObject( item ) || !HC_IsProtectedAddon( item ) || !HC_IsRelocated( item, house ) ||
            HC_ProtectedAddonFits( s, item, house ) || HC_IsStandardAddonParent( item )) continue;
        if( auto vet = HC_VetDecorationParent( item, house ); ValidateObject( vet ) &&
            !HC_AddonHasContents( house, vet ) && JSMapping->GetScript( 7610 ) != nullptr ) continue;
        auto parent = HC_IsStandardAddonParent( item ) ? item : CalcItemObjFromSer( item->GetTempVar( CITV_MORE ));
        if( ValidateObject( parent ) && HC_IsStandardAddonParent( parent ) && HC_IsRelocated( parent, house ) &&
            !HC_AddonHasContents( house, parent )) continue;
        // Known single-piece holiday add-ons can be safely converted to their deed.
        if( item->GetTag( "HolidayAddon" ).m_IntValue != 0 && GetTotalItemCount( item ) == 0 &&
            ( item->GetId() == 0x232C || item->GetId() == 0x232D )) continue;
        return false;
    }
    return true;
}

static bool HC_PrepareAddonDeeds( CChar *owner, CMultiObj *house, const HouseCustomSession &s,
    std::vector<std::pair<CItem *, CItem *>> &replacements )
{
    if( !house->UsesAosStorage() ) return true;
    std::vector<CItem *> parents;
    for( auto item : house->GetItemsInMultiList()->collection() )
    {
        if( !ValidateObject( item ) || !HC_IsProtectedAddon( item ) || !HC_IsRelocated( item, house ) ||
            HC_IsStandardAddonParent( item ) || HC_ProtectedAddonFits( s, item, house )) continue;
        auto vet = HC_VetDecorationParent( item, house );
        auto parent = ValidateObject( vet ) ? vet : CalcItemObjFromSer( item->GetTempVar( CITV_MORE ));
        if( !ValidateObject( vet ) && ( !ValidateObject( parent ) || !HC_IsStandardAddonParent( parent ) || !HC_IsRelocated( parent, house )))
            parent = item; // Supported single-piece holiday add-on.
        if( std::find( parents.begin(), parents.end(), parent ) == parents.end() )
            parents.push_back( parent );
    }
    if( parents.empty() ) return true;
    auto crate = house->GetAosMovingCrate();
    if( !ValidateObject( crate ))
    {
        crate = Items->CreateScriptItem( nullptr, owner, "aosmovingcrate", 1, OT_ITEM, false );
        if( !ValidateObject( crate )) return false;
        SI16 x = house->GetX(), y = house->GetY();
        SI08 z = house->GetZ();
        HC_FindCustomHouseEjectLocation( house, house, x, y, z );
        crate->SetLocation( x, y, z, house->WorldNumber(), house->GetInstanceId() );
        crate->SetMulti( INVALIDSERIAL, false );
        crate->SetVisible( VT_PERMHIDDEN );
        crate->ShouldSave( true );
        HC_SetIntTag( crate, "AosMovingCrateHouse", static_cast<SI32>( house->GetSerial() ));
        HC_SetIntTag( house, "AosMovingCrate", static_cast<SI32>( crate->GetSerial() ));
    }
    for( auto parent : parents )
    {
        if( HC_VetDecorationParent( parent, house ) == parent )
        {
            replacements.emplace_back( parent, nullptr ); // Original deed is the placed anchor.
            continue;
        }
        auto deed = Items->CreateScriptItem( nullptr, owner,
            HC_IsStandardAddonParent( parent ) ? parent->GetTag( "deed" ).m_StringValue : "WreathDeed", 1, OT_ITEM, false );
        if( !ValidateObject( deed )) return false;
        deed->SetColour( parent->GetColour() );
        deed->SetMulti( INVALIDSERIAL, false );
        deed->SetCont( crate, true );
        if( AosMovingCrateRoot( deed ) != crate )
        {
            deed->Delete();
            return false;
        }
        deed->SetLocation( 24 + static_cast<SI16>( deed->GetSerial() % 90 ),
            55 + static_cast<SI16>( deed->GetSerial() % 55 ), 0 );
        replacements.emplace_back( parent, deed );
    }
    return true;
}

static void HC_FinishAddonDeeds( CMultiObj *house, const std::vector<std::pair<CItem *, CItem *>> &replacements, bool commit )
{
    for( const auto &entry : replacements )
    {
        if( !commit )
        {
            if( ValidateObject( entry.second )) entry.second->Delete();
            continue;
        }
        auto parent = entry.first;
        if( !ValidateObject( parent )) continue;
        if( entry.second == nullptr )
        {
            auto crate = house->GetAosMovingCrate();
            auto script = JSMapping->GetScript( 7610 );
            if( ValidateObject( crate ) && script != nullptr && script->OnHousePackDecoration( parent, house, crate ) &&
                AosMovingCrateRoot( parent ) == crate )
            {
                HC_ClearRelocation( parent );
                parent->SetVisible( VT_VISIBLE );
                parent->SetMulti( INVALIDSERIAL, false );
                parent->SetLocation( 24 + static_cast<SI16>( parent->GetSerial() % 90 ),
                    55 + static_cast<SI16>( parent->GetSerial() % 55 ), 0 );
            }
            continue;
        }
        std::vector<CItem *> components;
        if( HC_IsStandardAddonParent( parent ))
            for( auto component : house->GetItemsInMultiList()->collection() )
                if( ValidateObject( component ) && component != parent && HC_IsProtectedAddon( component ) &&
                    component->GetTempVar( CITV_MORE ) == parent->GetSerial() )
                    components.push_back( component );
        for( auto component : components )
        {
            if( house->IsSecureContainer( component )) house->UnsecureContainer( component );
            house->ReleaseItem( component );
            component->Delete();
        }
        if( house->IsSecureContainer( parent )) house->UnsecureContainer( parent );
        house->ReleaseItem( parent );
        parent->Delete();
    }
}

static void HC_ReturnVendor( CMultiObj *house, CChar *vendor, SI16 x, SI16 y, SI08 z )
{
    vendor->SetLocation( x, y, z, house->WorldNumber(), house->GetInstanceId() );
    vendor->SetMulti( house, false );
    vendor->SetFrozen( vendor->GetTag( "AosRelocationFrozen" ).m_IntValue != 0 );
    vendor->SetVisible( static_cast<VisibleTypes>( vendor->GetTag( "AosRelocationVisible" ).m_IntValue ));
    HC_ClearRelocation( vendor );
    vendor->Teleport();
    if( auto crate = house->GetAosMovingCrate(); ValidateObject( crate ))
    {
        if( house->GetAosStoredStaffCount() == 0 && house->GetAosMovingCrateStorage() == 0 )
        {
            HC_SetIntTag( house, "AosMovingCrate", 0 );
            crate->Delete();
        }
        else crate->Dirty( UT_UPDATE );
    }
}

static void HC_RestoreRelocatedContents( CMultiObj *house, const HouseCustomSession &s )
{
    if( !house->UsesAosStorage() ) return;
    auto crate = house->GetAosMovingCrate();
    if( ValidateObject( crate ))
    {
        std::vector<CItem *> items, boxes;
        for( auto entry : crate->GetContainsList()->collection() )
        {
            if( !ValidateObject( entry )) continue;
            if( entry->GetTag( "AosPackingBox" ).m_IntValue == 1 )
            {
                boxes.push_back( entry );
                for( auto item : entry->GetContainsList()->collection() )
                    if( ValidateObject( item )) items.push_back( item );
            }
            else items.push_back( entry );
        }
        for( auto item : items )
        {
            if( !ValidateObject( item ) || !HC_IsRelocated( item, house )) continue;
            if( HC_ItemLocationFits( s, item ))
            {
                auto container = item->GetCont();
                const auto oldX = item->GetX(), oldY = item->GetY();
                const auto oldZ = item->GetZ();
                const auto kind = item->GetTag( "AosRelocationKind" ).m_IntValue;
                const auto movable = static_cast<SI08>( item->GetTag( "AosRelocationMovable" ).m_IntValue );
                item->SetCont( nullptr, true );
                item->SetLocation( static_cast<SI16>( house->GetX() + item->GetTag( "AosRelocationX" ).m_IntValue ),
                    static_cast<SI16>( house->GetY() + item->GetTag( "AosRelocationY" ).m_IntValue ),
                    static_cast<SI08>( house->GetZ() + item->GetTag( "AosRelocationZ" ).m_IntValue ),
                    house->WorldNumber(), house->GetInstanceId() );
                item->SetMulti( house, false );
                item->SetMovable( kind == 2 && movable == 2 ? 2 : 1 );
                if( kind == 2 ) house->SecureContainer( item );
                else if( kind == 1 ) house->LockDownItem( item );
                if(( kind == 2 && !house->IsSecureContainer( item )) || ( kind == 1 && !item->IsLockedDown() ))
                {
                    item->SetMovable( 1 );
                    item->SetMulti( INVALIDSERIAL, false );
                    item->SetCont( container, true );
                    item->SetLocation( oldX, oldY, oldZ );
                }
                else
                {
                    if( kind == 0 ) item->SetMovable( movable );
                    item->SetVisible( static_cast<VisibleTypes>( item->GetTag( "AosRelocationVisible" ).m_IntValue ));
                    item->Dirty( UT_UPDATE );
                }
            }
            // Displaced items become ordinary crate contents, never restored by a later session.
            HC_ClearRelocation( item );
        }
        for( auto box : boxes )
            if( ValidateObject( box ) && box->GetContainsList()->collection().empty() ) box->Delete();
        if( crate->GetContainsList()->collection().empty() && house->GetAosStoredStaffCount() == 0 )
        {
            crate->Delete();
            HC_SetIntTag( house, "AosMovingCrate", 0 );
        }
    }
    for( auto item : house->GetItemsInMultiList()->collection() )
        if( ValidateObject( item ) && HC_IsProtectedAddon( item ) && HC_IsRelocated( item, house ))
        {
            item->SetVisible( static_cast<VisibleTypes>( item->GetTag( "AosRelocationVisible" ).m_IntValue ));
            HC_ClearRelocation( item );
            item->Dirty( UT_UPDATE );
        }
    for( auto vendor : house->GetVendorList() )
    {
        if( !ValidateObject( vendor ) || !HC_IsRelocated( vendor, house ) || vendor->GetTag( "AosRelocationPending" ).m_IntValue != 0 ) continue;
        const auto x = vendor->GetTag( "AosRelocationX" ).m_IntValue;
        const auto y = vendor->GetTag( "AosRelocationY" ).m_IntValue;
        const auto z = vendor->GetTag( "AosRelocationZ" ).m_IntValue;
        if( HC_RelocationFits( s, x, y, z, 16 ))
            HC_ReturnVendor( house, vendor, static_cast<SI16>( house->GetX() + x ),
                static_cast<SI16>( house->GetY() + y ), static_cast<SI08>( house->GetZ() + z ));
        else HC_SetIntTag( vendor, "AosRelocationPending", 1 );
    }
}

// House owner chooses a new location by standing on it. A stored vendor is
// still the original NPC, with the same owner, inventory, prices and gold.
bool HC_CanRecoverStoredVendor( CMultiObj *house, CChar *actor, CChar *vendor )
{
    if( !ValidateObject( house ) || !ValidateObject( actor ) || !ValidateObject( vendor ) ||
        !house->UsesAosStorage() || house->CanBeObjType( OT_BOAT ) || !house->GetPublicStatus() ||
        house->IsAosCustomizationActive() || actor->IsNpc() || actor->IsDead() ||
        actor->GetMultiObj() != house || actor->WorldNumber() != house->WorldNumber() ||
        actor->GetInstanceId() != house->GetInstanceId() || ( vendor->GetNpcAiType() != AI_PLAYERVENDOR && vendor->GetNpcAiType() != AI_PLAYERBARKEEPER ) ||
        !HC_IsRelocated( vendor, house ) || house->GetAosHouseRole( actor ) < 0 )
        return false;
    const auto &vendors = house->GetVendorList();
    return std::find( vendors.begin(), vendors.end(), vendor ) != vendors.end() &&
        ( house->GetAosHouseRole( actor ) >= 4 || ( vendor->GetNpcAiType() != AI_PLAYERBARKEEPER && vendor->GetOwnerObj() == actor ));
}

bool HC_RelocateStoredVendor( CMultiObj *house, CChar *actor, CChar *selectedVendor )
{
    if( !HC_CanRecoverStoredVendor( house, actor, selectedVendor )) return false;
    HouseCustomSession state{};
    state.houseSerial = house->GetSerial();
    if( !HC_LoadFoundationTiles( actor->GetSocket(), state )) return false;
    HC_LoadSerializedDesignTiles( house, state.tiles );
    if( !HC_RelocationFits( state, actor->GetX() - house->GetX(), actor->GetY() - house->GetY(),
        actor->GetZ() - house->GetZ(), 16, false )) return false;
    for( auto vendor : house->GetVendorList() )
    {
        if( !ValidateObject( vendor ) || HC_IsRelocated( vendor, house )) continue;
        if( vendor->GetX() == actor->GetX() && vendor->GetY() == actor->GetY() &&
            std::abs( vendor->GetZ() - actor->GetZ() ) < 16 ) return false;
    }
    for( auto item : house->GetItemsInMultiList()->collection() )
    {
        if( !ValidateObject( item ) || item == house || item->GetCont() != nullptr || item->GetVisible() != VT_VISIBLE ||
            item->GetX() != actor->GetX() || item->GetY() != actor->GetY() ) continue;
        const auto &tile = Map->SeekTile( item->GetId() );
        if( item->GetZ() < actor->GetZ() + 16 && item->GetZ() + std::max<SI32>( 1, tile.Height() ) > actor->GetZ() &&
            ( tile.CheckFlag( TF_BLOCKING ) || item->GetType() == IT_DOOR || item->GetType() == IT_LOCKEDDOOR ))
            return false;
    }
    HC_ReturnVendor( house, selectedVendor, actor->GetX(), actor->GetY(), actor->GetZ() );
    return true;
}

static bool HC_EjectCustomHouseContents( CChar *customizer, CItem *houseItem, CMultiObj *mMulti, bool includeCustomizer )
{
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return false;

    SI16 ejectX = houseItem->GetX();
    SI16 ejectY = houseItem->GetY();
    SI08 ejectZ = houseItem->GetZ();
    HC_FindCustomHouseEjectLocation( houseItem, mMulti, ejectX, ejectY, ejectZ );

    std::vector<CItem *> itemsToMove;
    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        for( const auto &obj : itemList->collection() )
        {
            CItem *item = static_cast<CItem *>( obj );
            if( !ValidateObject( item ))
                continue;

            if( item == houseItem || item->GetObjType() == OT_MULTI || item->GetObjType() == OT_BOAT )
                continue;

            if( item->GetCont() != nullptr || item->IsHeldOnCursor() || AosMovingCrateRoot( item ) != nullptr )
                continue;
            if( IsCustomHouseItem( item ) || IsCustomHouseFixture( item ) || IsCustomFoundationStepItem( item ) || IsCustomFoundationSignFixture( item ))
                continue;
            ItemTypes itemType = item->GetType();
            if( itemType == IT_DOOR || itemType == IT_LOCKEDDOOR || itemType == IT_HOUSESIGN )
                continue;
            if( mMulti->UsesAosStorage() && HC_IsProtectedAddon( item ))
            {
                if( !includeCustomizer )
                {
                    if( !HC_IsRelocated( item, mMulti )) HC_RecordRelocation( item, mMulti );
                    item->SetVisible( VT_PERMHIDDEN );
                    item->RemoveFromSight();
                }
                continue;
            }
            if( item->GetVisible() != VT_VISIBLE ) continue;
            if( mMulti->UsesAosStorage() && item->GetMovable() == 2 && !mMulti->IsSecureContainer( item ) && !item->IsLockedDown() )
                continue;

            itemsToMove.push_back( item );
        }
    }

    // Packing containers are real saved items; the house and crate link each other by serial.
    // Never eject player belongings onto the ground if a crate cannot be allocated.
    CChar *packingOwner = ValidateObject( customizer ) ? customizer : mMulti->GetOwnerObj();
    if( mMulti->UsesAosStorage() && !itemsToMove.empty() && !ValidateObject( packingOwner ))
        return false;
    CItem *crate = mMulti->GetAosMovingCrate();
    if( mMulti->UsesAosStorage() && ( !itemsToMove.empty() || mMulti->GetVendorCount() > 0 || mMulti->GetBarkeepCount() > 0 ) && !ValidateObject( crate ))
    {
        crate = Items->CreateScriptItem( nullptr, packingOwner, "aosmovingcrate", 1, OT_ITEM, false );
        if( !ValidateObject( crate )) return false;
        crate->SetLocation( ejectX, ejectY, ejectZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
        crate->SetMulti( INVALIDSERIAL, false );
        crate->SetVisible( VT_PERMHIDDEN );
        crate->ShouldSave( true );
        HC_SetIntTag( crate, "AosMovingCrateHouse", static_cast<SI32>( mMulti->GetSerial() ));
        HC_SetIntTag( mMulti, "AosMovingCrate", static_cast<SI32>( crate->GetSerial() ));
    }
    if( ValidateObject( crate ))
    {
        crate->SetVisible( VT_PERMHIDDEN );
        crate->RemoveFromSight();
    }
    for( auto item : itemsToMove )
    {
        if( !ValidateObject( item )) continue;
        if( !mMulti->UsesAosStorage() )
        {
            item->SetLocation( ejectX, ejectY, ejectZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
            continue;
        }

        if( item->GetCont() == nullptr )
        {
            HC_RecordRelocation( item, mMulti );
            HC_SetIntTag( item, "AosRelocationMovable", item->GetMovable() );
            HC_SetIntTag( item, "AosRelocationKind", mMulti->IsSecureContainer( item ) ? 2 : ( item->IsLockedDown() ? 1 : 0 ));
        }

        // Keep each original container and its children intact.
        CItem *box = nullptr;
        for( auto candidate : crate->GetContainsList()->collection() )
        {
            if( ValidateObject( candidate ) && candidate->GetTag( "AosPackingBox" ).m_IntValue == 1 &&
                candidate->GetContainsList()->collection().size() < 20 )
            {
                box = candidate;
                break;
            }
        }
        if( !ValidateObject( box ))
        {
            box = Items->CreateScriptItem( nullptr, packingOwner, "aospackingbox", 1, OT_ITEM, false );
            if( ValidateObject( box ))
            {
                const auto index = crate->GetContainsList()->collection().size();
                HC_SetIntTag( box, "AosPackingBox", 1 );
                box->SetCont( crate, true );
                box->SetLocation( static_cast<SI16>( 16 + ( index % 5 ) * 25 ), static_cast<SI16>( 51 + (( index / 5 ) % 3 ) * 25 ), 0 );
            }
        }
        // If a subcontainer allocation fails, keep the original item directly in the crate.
        if( mMulti->IsSecureContainer( item )) mMulti->UnsecureContainer( item );
        mMulti->ReleaseItem( item );
        item->SetMovable( 1 );
        item->SetMulti( INVALIDSERIAL, false );
        item->SetCont( ValidateObject( box ) ? box : crate, true );
        item->SetLocation( 24 + static_cast<SI16>( item->GetSerial() % 90 ), 55 + static_cast<SI16>( item->GetSerial() % 55 ), 0 );
    }

    std::vector<CChar *> charsToMove;
    auto charList = mMulti->GetCharsInMultiList();
    if( charList != nullptr )
    {
        for( const auto &obj : charList->collection() )
        {
            CChar *chr = static_cast<CChar *>( obj );
            if( !ValidateObject( chr ))
                continue;

            if( !includeCustomizer && chr == customizer )
                continue;

            charsToMove.push_back( chr );
        }
    }

    for( auto chr : charsToMove )
    {
        if( !ValidateObject( chr ))
            continue;

        if( mMulti->UsesAosStorage() && ( chr->GetNpcAiType() == AI_PLAYERVENDOR || chr->GetNpcAiType() == AI_PLAYERBARKEEPER ) )
        {
            if( HC_IsRelocated( chr, mMulti )) continue;
            HC_RecordRelocation( chr, mMulti );
            HC_SetIntTag( chr, "AosRelocationFrozen", chr->IsFrozen() ? 1 : 0 );
            chr->SetFrozen( true );
            chr->SetVisible( VT_PERMHIDDEN );
            chr->RemoveFromSight();
            chr->SetLocation( ejectX, ejectY, ejectZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
            chr->SetMulti( mMulti, false );
            continue;
        }
        chr->SetLocation( ejectX, ejectY, ejectZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
        chr->Teleport();
    }
    return true;
}

static bool HC_FindTeleporterDestination( const std::vector<HouseTileEntry> &tiles, const HouseTileEntry &source, SI08 &destZ )
{
    std::vector<SI08> floors;
    for( const auto &tile : tiles )
    {
        if( tile.x == source.x && tile.y == source.y && HC_IsTeleporterComponentTile( tile.id ))
            floors.push_back( tile.z );
    }

    std::sort( floors.begin(), floors.end() );
    floors.erase( std::unique( floors.begin(), floors.end() ), floors.end() );

    if( floors.size() < 2 )
        return false;

    for( size_t i = 0; i < floors.size(); ++i )
    {
        if( floors[i] != source.z )
            continue;

        destZ = floors[( i + 1 ) % floors.size()];
        return true;
    }

    return false;
}

static void HC_RebuildCustomHouseFixtures( CChar *chr, CItem *houseItem, CMultiObj *mMulti, const std::vector<HouseTileEntry> &tiles )
{
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    std::map<std::tuple<SI16, SI16, SI08, UI16>, TAGMAPOBJECT> doorAccess;
    for( auto item : mMulti->GetItemsInMultiList()->collection() )
    {
        if( !ValidateObject( item ) || !IsCustomHouseFixture( item ) ||
            ( item->GetType() != IT_DOOR && item->GetType() != IT_LOCKEDDOOR )) continue;
        const auto access = item->GetTag( "AosHouseAccess" );
        if( access.m_ObjectType != TAGMAP_TYPE_INT || access.m_IntValue < 1 || access.m_IntValue > 4 ) continue;
        SI16 x = item->GetX(), y = item->GetY();
        UI16 art = item->GetId();
        if( item->IsDoorOpen() )
        {
            x -= item->GetTag( "DOOR_X" ).m_IntValue;
            y -= item->GetTag( "DOOR_Y" ).m_IntValue;
            art -= item->GetTag( "DOOR_ID" ).m_IntValue;
        }
        doorAccess.emplace( std::make_tuple( x, y, item->GetZ(), art ), access );
    }
    HC_DeleteCustomHouseFixtures( mMulti );

    const SI16 baseX = houseItem->GetX();
    const SI16 baseY = houseItem->GetY();
    const SI08 baseZ = houseItem->GetZ();

    struct TeleporterFixture
    {
        CItem *item;
        HouseTileEntry tile;
    };

    std::vector<TeleporterFixture> teleporters;

    for( const auto &tile : tiles )
    {
        if( !HC_IsFixtureComponentTile( tile.id ))
            continue;

        const SI16 worldX = static_cast<SI16>( baseX + tile.x );
        const SI16 worldY = static_cast<SI16>( baseY + tile.y );
        const SI08 worldZ = static_cast<SI08>( baseZ + tile.z );

        CItem *fixture = Items->CreateItem( nullptr, chr, tile.id, 1, 0, OT_ITEM, false, true,
            houseItem->WorldNumber(), houseItem->GetInstanceId(), worldX, worldY, worldZ );
        if( !ValidateObject( fixture ))
            continue;

        fixture->SetLocation( worldX, worldY, worldZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
        fixture->SetMovable( 2 );
        fixture->SetDecayable( false );
        fixture->SetTempVar( CITV_MORE, houseItem->GetSerial() );
        fixture->SetMulti( mMulti );
        HC_SetIntTag( fixture, "customhousefixture", 1 );

        if( HC_IsDoorComponentTile( tile.id ))
        {
            fixture->SetType( IT_DOOR );
            HC_SetStringTag( fixture, "DoorType", "interior" );
            auto previous = doorAccess.find( std::make_tuple( worldX, worldY, worldZ, tile.id ));
            if( previous != doorAccess.end() )
            {
                fixture->SetTag( "AosHouseAccess", previous->second );
                if( previous->second.m_IntValue > 1 ) fixture->SetType( IT_LOCKEDDOOR );
            }
        }
        else if( HC_IsTeleporterComponentTile( tile.id ))
        {
            fixture->SetType( IT_OBJTELEPORTER );
            teleporters.push_back({ fixture, tile });
            continue;
        }

        fixture->Update();
    }

    for( size_t i = 0; i < teleporters.size(); ++i )
    {
        CItem *tp = teleporters[i].item;
        if( !ValidateObject( tp ))
            continue;

        for( size_t j = 1; j <= teleporters.size(); ++j )
        {
            TeleporterFixture &target = teleporters[( i + j ) % teleporters.size()];
            if( !ValidateObject( target.item ) || target.item == tp || target.tile.id != teleporters[i].tile.id )
                continue;

            tp->SetTempVar( CITV_MOREX, static_cast<UI32>( target.item->GetX() ));
            tp->SetTempVar( CITV_MOREY, static_cast<UI32>( target.item->GetY() ));
            tp->SetTempVar( CITV_MOREZ, static_cast<UI32>( target.item->GetZ() ));
            break;
        }

        tp->Update();
    }
}

bool HC_LoadCommittedDesignTiles( CMultiObj *mMulti, std::vector<HouseTileEntry> &tiles )
{
    if( !HC_LoadSerializedDesignTiles( mMulti, tiles ))
        return false;

    for( auto it = tiles.begin(); it != tiles.end(); )
    {
        if( HC_IsFixtureComponentTile( it->id ))
            it = tiles.erase( it );
        else
            ++it;
    }

    return true;
}

bool HC_SendCommittedDesignState( CSocket *sock, CMultiObj *mMulti, bool enableResponse, bool allowActiveSession )
{
    if( sock == nullptr || !ValidateObject( mMulti ) || !sock->LoginComplete() )
        return false;

    CChar *viewer = sock->CurrcharObj();
    if( !ValidateObject( viewer ))
        return false;

    if( !allowActiveSession && HC_IsSessionForHouse( sock, mMulti->GetSerial() ))
        return false;

    std::vector<HouseTileEntry> customTiles;
    if( !HC_LoadCommittedDesignTiles( mMulti, customTiles ))
        return false;

    HouseCustomSession state;
    state.houseSerial = mMulti->GetSerial();
    state.revision = HC_GetCommittedDesignRevision( mMulti );
    state.clientLevel = 1;
    state.floor = 0;
    state.minX = 0;
    state.maxX = 0;
    state.minY = 0;
    state.maxY = 0;
    state.tiles = customTiles;
    state.baseTiles.clear();
    state.originalTiles.clear();
    state.backupTiles.clear();

    HC_LoadFoundationTiles( sock, state );
    if( !HC_SerializedDesignStoresFoundationSteps( mMulti ))
        HC_AddFoundationStepTiles( state );

    CPHouseDesignStateGeneral generalState( state.houseSerial, state.revision );
    sock->Send( &generalState );

    std::vector<HouseTileEntry> sendTiles;
    HC_BuildCombinedTiles( state, sendTiles );
    CPHouseDesignStateDetailed detailedState( state.houseSerial, state.revision, sendTiles, enableResponse );
    sock->Send( &detailedState );
    return true;
}

bool HC_SyncSessionFixtures( CSocket *sock, const HouseCustomSession &s )
{
    if( sock == nullptr )
        return false;

    CChar *chr = sock->CurrcharObj();
    if( !ValidateObject( chr ))
        return false;

    CItem *houseItem = CalcItemObjFromSer( s.houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ))
        return false;

    HC_DeleteCustomHouseFixtures( mMulti );
    HC_RebuildCustomHouseFixtures( chr, houseItem, mMulti, s.tiles );
    return true;
}

static bool IsCustomFoundationStepItem( CItem *i )
{
    if( !ValidateObject( i ))
        return false;

    TAGMAPOBJECT t = i->GetTag( "customfoundationstep" );
    return ( t.m_ObjectType == TAGMAP_TYPE_INT && t.m_IntValue == 1 );
}

static bool IsCustomFoundationSignFixture( CItem *i )
{
    if( !ValidateObject( i ))
        return false;

    TAGMAPOBJECT t = i->GetTag( "customfoundationsignfixture" );
    return ( t.m_ObjectType == TAGMAP_TYPE_INT && t.m_IntValue == 1 );
}

static void SetCustomFoundationFixtureTag( CItem *i, const char *tagName )
{
    if( !ValidateObject( i ) || tagName == nullptr )
        return;

    TAGMAPOBJECT tagObject;
    tagObject.m_ObjectType = TAGMAP_TYPE_INT;
    tagObject.m_IntValue = 1;
    tagObject.m_Destroy = false;
    tagObject.m_StringValue = "";
    i->SetTag( tagName, tagObject );
}

static void SetIntTag( CItem *i, const char *tagName, SI32 value )
{
    if( !ValidateObject( i ) || tagName == nullptr )
        return;

    TAGMAPOBJECT tagObject;
    tagObject.m_ObjectType = TAGMAP_TYPE_INT;
    tagObject.m_IntValue = value;
    tagObject.m_Destroy = false;
    tagObject.m_StringValue = "";
    i->SetTag( tagName, tagObject );
}

static SI32 GetIntTag( CItem *i, const char *tagName, SI32 defaultValue )
{
    if( !ValidateObject( i ) || tagName == nullptr )
        return defaultValue;

    TAGMAPOBJECT tagObject = i->GetTag( tagName );
    if( tagObject.m_ObjectType == TAGMAP_TYPE_INT )
        return tagObject.m_IntValue;

    return defaultValue;
}

static void SetCustomFoundationSignFixtureTag( CItem *i )
{
    SetCustomFoundationFixtureTag( i, "customfoundationsignfixture" );
}

static void SetCustomFoundationSignFixtureType( CItem *i, SI32 fixtureType )
{
    SetIntTag( i, CUSTOM_SIGN_FIXTURE_TYPE_TAG, fixtureType );
}

static void HC_AddFoundationStepTiles( HouseCustomSession &s )
{
    if( !Map->IsValidTile( CUSTOM_FOUNDATION_STEP_ID ))
        return;

    const SI16 y = s.maxY;

    for( SI16 x = static_cast<SI16>( s.minX + 1 ); x <= s.maxX; ++x )
    {
        if( x < -128 || x > 127 || y < -128 || y > 127 )
            continue;

        bool exists = false;
        for( const auto &tile : s.baseTiles )
        {
            if( tile.id == CUSTOM_FOUNDATION_STEP_ID && tile.x == x && tile.y == y && tile.z == DESIGN_FOUNDATION_Z )
            {
                exists = true;
                break;
            }
        }

        for( const auto &tile : s.tiles )
        {
            if( tile.x == x && tile.y == y && HC_IsExteriorStepTile( tile.id ) && HC_IsExteriorStepLocation( s, tile.x, tile.y, tile.z ))
            {
                exists = true;
                break;
            }
        }

        if( exists )
            continue;

        HouseTileEntry e;
        e.id = CUSTOM_FOUNDATION_STEP_ID;
        e.x = static_cast<SI08>( x );
        e.y = static_cast<SI08>( y );
        e.z = DESIGN_FOUNDATION_Z;
        s.tiles.push_back( e );
    }
}

static void HC_EnsureFoundationStepItems( CChar *chr, CItem *houseItem, CMultiObj *mMulti )
{
    if( !ValidateObject( chr ) || !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    if( !IsCustomFoundationId( mMulti->GetId() ))
        return;

    const UI16 multiNum = static_cast<UI16>( mMulti->GetId() - 0x4000 );
    if( !Map->MultiExists( multiNum ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        std::vector<CItem*> toDelete;
        for( const auto &obj : itemList->collection() )
        {
            CItem *it = static_cast<CItem*>( obj );
            if( IsCustomFoundationStepItem( it ))
                toDelete.push_back( it );
        }

        for( auto it : toDelete )
        {
            if( ValidateObject( it ))
                it->Delete();
        }
    }
}

static CItem *HC_FindHouseSign( CItem *houseItem, CMultiObj *mMulti )
{
    if( !ValidateObject( houseItem ))
        return nullptr;

    CItem *sign = nullptr;
    if( ValidateObject( mMulti ))
        sign = CalcItemObjFromSer( mMulti->GetTempVar( CITV_MORE ));

    if( ValidateObject( sign ) && sign->GetType() == IT_HOUSESIGN )
        return sign;

    sign = CalcItemObjFromSer( houseItem->GetTempVar( CITV_MORE ));
    if( ValidateObject( sign ) && sign->GetType() == IT_HOUSESIGN )
        return sign;

    CItem *nearestSign = nullptr;
    SI32 nearestDistance = INT_MAX;
    for( auto &MapArea : MapRegion->PopulateList( houseItem ))
    {
        if( MapArea == nullptr )
            continue;

        auto regItems = MapArea->GetItemList();
        for( const auto &obj : regItems->collection() )
        {
            CItem *item = static_cast<CItem*>( obj );
            if( !ValidateObject( item ) || item->GetType() != IT_HOUSESIGN || IsCustomFoundationSignFixture( item ))
                continue;

            if( item->GetTempVar( CITV_MORE ) != houseItem->GetSerial() )
                continue;

            const SI32 distance = std::abs( item->GetX() - houseItem->GetX() ) + std::abs( item->GetY() - houseItem->GetY() );
            if( distance < nearestDistance )
            {
                nearestSign = item;
                nearestDistance = distance;
            }
        }
    }

    return nearestSign;
}

static CItem *HC_CreateFoundationSignStatic( CItem *houseItem, CMultiObj *mMulti, UI16 id, SI16 x, SI16 y, SI08 z, const char *name )
{
    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ) || !Map->IsValidTile( id ))
        return nullptr;

    CItem *item = Items->CreateBaseItem( houseItem->WorldNumber(), OT_ITEM, houseItem->GetInstanceId(), true );
    if( !ValidateObject( item ))
        return nullptr;

    item->SetId( id );
    item->SetLocation( x, y, z, houseItem->WorldNumber(), houseItem->GetInstanceId() );
    if( name != nullptr && name[0] != '\0' )
        item->SetName( name );

    item->SetMovable( 2 );
    item->SetDecayable( false );
    item->SetTempVar( CITV_MORE, houseItem->GetSerial() );
    item->SetMulti( mMulti );
    item->Update();
    return item;
}

static bool HC_IsPossibleFoundationSignSupportGraphic( UI16 id )
{
    if( id == CUSTOM_SIGNPOST_ID || id == CUSTOM_SIGNHANGER_ID )
        return true;

    return ( id >= 0x0B97 && id <= 0x0BA2 );
}

static void HC_EnsureFoundationSignFixtures( CChar *chr, CItem *houseItem, CMultiObj *mMulti )
{
    if( !ValidateObject( chr ) || !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    if( !IsCustomFoundationId( mMulti->GetId() ))
        return;

    const UI16 multiNum = static_cast<UI16>( mMulti->GetId() - 0x4000 );
    if( !Map->MultiExists( multiNum ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        std::vector<CItem*> toDelete;
        for( const auto &obj : itemList->collection() )
        {
            CItem *it = static_cast<CItem*>( obj );
            if( IsCustomFoundationSignFixture( it ))
                toDelete.push_back( it );
        }

        for( auto it : toDelete )
        {
            if( ValidateObject( it ))
                it->Delete();
        }
    }

    const auto& structure = Map->SeekMulti( multiNum );
    const SI16 baseX = houseItem->GetX();
    const SI16 baseY = houseItem->GetY();
    const SI08 baseZ = houseItem->GetZ();
    SI16 signX = static_cast<SI16>( baseX + structure.minX );
    SI16 signY = static_cast<SI16>( baseY + structure.maxY + 1 );
    SI08 signZ = static_cast<SI08>( baseZ + 7 );

    CItem *sign = HC_FindHouseSign( houseItem, mMulti );
    if( ValidateObject( sign ) && sign->GetType() == IT_HOUSESIGN )
    {
        sign->SetLocation( signX, signY, signZ, houseItem->WorldNumber(), houseItem->GetInstanceId() );
        sign->SetTempVar( CITV_MORE, houseItem->GetSerial() );
        houseItem->SetTempVar( CITV_MORE, sign->GetSerial() );
        mMulti->SetTempVar( CITV_MORE, sign->GetSerial() );
        sign->SetMovable( 2 );
        sign->SetDecayable( false );
        sign->SetMulti( mMulti );
        sign->Update();
    }

    const SI16 postY = static_cast<SI16>( signY - 1 );
    UI16 postId = static_cast<UI16>( GetIntTag( houseItem, CUSTOM_SIGNPOST_ID_TAG, CUSTOM_SIGNPOST_ID ));
    UI16 hangerId = static_cast<UI16>( GetIntTag( houseItem, CUSTOM_SIGNHANGER_ID_TAG, CUSTOM_SIGNHANGER_ID ));

    // GetTag returns an integer-valued empty object for a missing tag on some
    // objects, so GetIntTag can yield zero instead of its supplied default.
    // Never create sign supports with item ID zero (the client's UNUSED art).
    if( postId == 0 || !Map->IsValidTile( postId ))
        postId = CUSTOM_SIGNPOST_ID;

    if( hangerId == 0 || !Map->IsValidTile( hangerId ))
        hangerId = CUSTOM_SIGNHANGER_ID;

    SetIntTag( houseItem, CUSTOM_SIGNPOST_ID_TAG, postId );
    SetIntTag( houseItem, CUSTOM_SIGNHANGER_ID_TAG, hangerId );
    SetIntTag( mMulti, CUSTOM_SIGNPOST_ID_TAG, postId );
    SetIntTag( mMulti, CUSTOM_SIGNHANGER_ID_TAG, hangerId );

    itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        std::vector<CItem*> toDelete;
        for( const auto &obj : itemList->collection() )
        {
            CItem *it = static_cast<CItem*>( obj );
            if( !ValidateObject( it ) || it->GetType() == IT_HOUSESIGN )
                continue;

            const bool atPost = ( it->GetX() == signX && it->GetY() == postY && it->GetZ() == signZ );
            const bool atHanger = ( it->GetX() == signX && it->GetY() == signY && it->GetZ() == signZ );
            if(( atPost || atHanger ) && HC_IsPossibleFoundationSignSupportGraphic( it->GetId() ))
                toDelete.push_back( it );
        }

        for( auto it : toDelete )
        {
            if( ValidateObject( it ))
                it->Delete();
        }
    }

    CItem *post = HC_CreateFoundationSignStatic( houseItem, mMulti, postId, signX, postY, signZ, "a wooden signpost" );
    if( ValidateObject( post ))
    {
        SetCustomFoundationSignFixtureTag( post );
        SetCustomFoundationSignFixtureType( post, CUSTOM_SIGN_FIXTURE_POST );
    }

    CItem *hanger = HC_CreateFoundationSignStatic( houseItem, mMulti, hangerId, signX, signY, signZ, "a sign hanger" );
    if( ValidateObject( hanger ))
    {
        SetCustomFoundationSignFixtureTag( hanger );
        SetCustomFoundationSignFixtureType( hanger, CUSTOM_SIGN_FIXTURE_HANGER );
    }
}

bool HC_SetCustomizationFixture( CSocket *sock, CItem *houseItem, UI08 action, UI16 value )
{
    if( sock == nullptr || !ValidateObject( houseItem ) || cwmWorldState->ServerData()->ExpansionCoreShardEra() < ER_AOS )
        return false;

    CChar *chr = sock->CurrcharObj();
    if( !ValidateObject( chr ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ) || mMulti->GetSerial() != houseItem->GetSerial() || mMulti->GetAosHouseRole( chr ) < 4 ||
        chr->WorldNumber() != houseItem->WorldNumber() || chr->GetInstanceId() != houseItem->GetInstanceId() ||
        !ObjInRange( chr, houseItem, 24 ))
        return false;

    if( !IsCustomFoundationId( mMulti->GetId() ))
        return false;

    switch( action )
    {
        case 0: // Sign hanger
        {
            if( !Map->IsValidTile( value ))
                return false;

            SetIntTag( houseItem, CUSTOM_SIGNHANGER_ID_TAG, value );
            SetIntTag( mMulti, CUSTOM_SIGNHANGER_ID_TAG, value );
            HC_EnsureFoundationSignFixtures( chr, houseItem, mMulti );
            HC_RefreshHouseToClient( sock, houseItem, mMulti );
            return true;
        }
        case 1: // Signpost
        {
            if( !Map->IsValidTile( value ))
                return false;

            SetIntTag( houseItem, CUSTOM_SIGNPOST_ID_TAG, value );
            SetIntTag( mMulti, CUSTOM_SIGNPOST_ID_TAG, value );
            HC_EnsureFoundationSignFixtures( chr, houseItem, mMulti );
            HC_RefreshHouseToClient( sock, houseItem, mMulti );
            return true;
        }
        case 2: // Foundation style
        {
            if( value > FT_Stone )
                return false;

            SetIntTag( houseItem, "foundationType", value );
            SetIntTag( mMulti, "foundationType", value );

            HouseCustomSession *s = HC_GetSession( sock );
            if( s != nullptr && s->houseSerial == houseItem->GetSerial() )
            {
                if( HC_LoadFoundationTiles( sock, *s ))
                {
                    HC_BumpRevision( *s );
                    HC_SendDesignState( sock, *s );
                }
            }
            else
            {
                HC_SendCommittedDesignState( sock, mMulti, false, true );
            }

            houseItem->Update( sock );
            return true;
        }
        default:
            break;
    }

    return false;
}

static std::vector<std::string> HC_SplitTabLine( const std::string &line )
{
    std::vector<std::string> tokens;
    std::stringstream ss( line );
    std::string token;
    while( std::getline( ss, token, '\t' ))
    {
        tokens.push_back( token );
    }
    return tokens;
}

static bool HC_ParseComponentId( const std::vector<std::string> &tokens, size_t index, UI16 &value )
{
    if( index >= tokens.size() || tokens[index].empty() )
        return false;

    SI32 parsed = 0;
    try
    {
        parsed = static_cast<SI32>( std::stol( tokens[index], nullptr, 0 ));
    }
    catch( ... )
    {
        return false;
    }

    if( parsed <= 0 || parsed > 0xFFFF )
        return false;

    value = static_cast<UI16>( parsed );
    return true;
}

// Component files include an expansion feature mask separate from the art ID.
// A modern client must not allow later-era materials on an AoS-only shard.
static bool HC_ComponentEraAllowed( const std::vector<std::string> &tokens, size_t index )
{
    if( index >= tokens.size() || tokens[index].empty() )
        return false;
    UI32 mask = 0;
    try
    {
        mask = static_cast<UI32>( std::stoul( tokens[index], nullptr, 0 ));
    }
    catch( ... )
    {
        return false;
    }
    const auto era = cwmWorldState->ServerData()->ExpansionCoreShardEra();
    UI32 allowed = 0;
    if( era >= ER_SE ) allowed |= 0x40;
    if( era >= ER_ML ) allowed |= 0x80 | 0x200 | 0x400;
    if( era >= ER_SA ) allowed |= 0x10000;
    if( era >= ER_HS ) allowed |= 0x40000 | 0x80000 | 0x100000;
    if( era >= ER_TOL ) allowed |= 0x200000 | 0x400000;
    return ( mask & ~allowed ) == 0;
}

static bool HC_ParseComponentFlag( const std::vector<std::string> &tokens, size_t index, bool &value )
{
    if( index >= tokens.size() || tokens[index].empty() )
        return false;

    try
    {
        value = ( std::stol( tokens[index], nullptr, 0 ) != 0 );
    }
    catch( ... )
    {
        return false;
    }

    return true;
}

static bool HC_OpenComponentFile( const std::string &fileName, std::ifstream &input, std::string &resolvedPath )
{
    const std::string dataDir = cwmWorldState->ServerData()->Directory( CSDDP_DATA );
    const std::string rootDir = cwmWorldState->ServerData()->Directory( CSDDP_ROOT );
    const std::array<std::string, 7> componentDirs =
    {
        dataDir,
        rootDir + "data/components/",
        "data/components/",
        "../data/components/",
        "../../data/components/",
        "../../../data/components/",
        "../../../../data/components/"
    };

    for( const auto &dir : componentDirs )
    {
        resolvedPath = dir + fileName;
        input.open( resolvedPath.c_str() );
        if( input.is_open() )
            return true;

        input.clear();
    }

    resolvedPath = componentDirs.front() + fileName;
    return false;
}

static std::unordered_map<UI16, HouseStairComponent> HC_LoadStairComponents()
{
    std::unordered_map<UI16, HouseStairComponent> components;
    std::ifstream input;
    std::string fileName;
    if( !HC_OpenComponentFile( "stairs.txt", input, fileName ))
    {
        Console.Warning( oldstrutil::format( "Unable to load custom housing stair components from %s", fileName.c_str() ));
        return components;
    }

    std::string line;
    UI32 lineNo = 0;
    while( std::getline( input, line ))
    {
        ++lineNo;
        if( line.empty() || lineNo <= 2 )
            continue;

        const auto tokens = HC_SplitTabLine( line );
        if( tokens.size() < 15 || !HC_ComponentEraAllowed( tokens, 14 ))
            continue;

        UI16 blockId = 0;
        UI16 northId = 0;
        UI16 eastId = 0;
        UI16 southId = 0;
        UI16 westId = 0;
        if( !HC_ParseComponentId( tokens, 1, blockId ))
            continue;

        HC_ParseComponentId( tokens, 2, northId );
        HC_ParseComponentId( tokens, 3, eastId );
        HC_ParseComponentId( tokens, 4, southId );
        HC_ParseComponentId( tokens, 5, westId );

        const std::array<UI16, 4> stairIds = { northId, eastId, southId, westId };
        const std::array<SI08, 4> xSteps = { 0, 1, 0, -1 };
        const std::array<SI08, 4> ySteps = { -1, 0, 1, 0 };

        for( size_t dir = 0; dir < stairIds.size(); ++dir )
        {
            UI16 multiId = 0;
            if( !HC_ParseComponentId( tokens, 10 + dir, multiId ) || stairIds[dir] == 0 )
                continue;

            HouseStairComponent component;
            component.blockId = blockId;
            component.stairId = stairIds[dir];
            component.xStep = xSteps[dir];
            component.yStep = ySteps[dir];
            components[multiId] = component;
        }
    }

    return components;
}

static bool HC_FindStairComponent( UI16 multiId, HouseStairComponent &component )
{
    static const std::unordered_map<UI16, HouseStairComponent> components = HC_LoadStairComponents();
    auto it = components.find( multiId );
    if( it == components.end() )
        return false;

    component = it->second;
    return true;
}

static bool HC_IsKnownExteriorStepTile( UI16 id )
{
    static const std::unordered_set<UI16> knownStepIds =
    {
        0x03EE, 0x03EF, 0x0709, 0x070A, 0x071E, 0x071F, 0x0721, 0x0722,
        0x0736, 0x0737, 0x0738, 0x0739, 0x0749, 0x0750, 0x0751, 0x076C,
        0x076D, 0x0788, 0x0789, 0x07A3, 0x07A4, 0x07BA, 0x07BB, 0x07BC,
        0x35D2, 0x35D3, 0x35D4, 0x35D5, 0x35D6, 0x3609, 0x360A, 0x360B,
        0x360C, 0x360D, 0x4317, 0x4318, 0x435A, 0x435B, 0x435C, 0x435D,
        0x435E, 0x435F, 0x4360, 0x4361, 0x4362, 0x4363, 0x4364, 0x4365,
        0x4B04, 0x4B05, 0x4B07, 0x4B33, 0x4B34, 0x7807, 0x7808, 0x7809,
        0x780A, 0x780B, 0x9AEA, 0x9AEB, 0x9AEC, 0x9AED, 0x9AEE, 0x9B4F,
        0x9B50, 0x9B51, 0x9B52, 0x9B53
    };

    return knownStepIds.find( id ) != knownStepIds.end();
}

static std::unordered_set<UI16> HC_LoadExteriorStepComponents()
{
    std::unordered_set<UI16> components;
    HC_LoadComponentIdsFromFile( components, "stairs.txt", 1, 9 );
    return components;
}

static bool HC_IsExteriorStepTile( UI16 id )
{
    if( HC_IsKnownExteriorStepTile( id ))
        return true;

    static const std::unordered_set<UI16> exteriorStepComponents = HC_LoadExteriorStepComponents();
    return ( exteriorStepComponents.find( id ) != exteriorStepComponents.end() );
}

static bool HC_CanPlaceExteriorStepTile( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( !Map->IsValidTile( id ) || !HC_IsExteriorStepTile( id ) || !HC_IsExteriorStepLocation( s, x, y, z ))
        return false;

    return true;
}

static bool HC_IsExteriorStepLocation( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z )
{
    if( x < s.minX || x > s.maxX )
        return false;

    if( y < static_cast<SI08>( s.maxY - 3 ) || y > s.maxY )
        return false;

    if( y == s.maxY && z == 0 )
        return true;

    if( z < DESIGN_FOUNDATION_Z || z > static_cast<SI08>( FloorToDesignZ( 0 ) + 20 ))
        return false;

    return true;
}

static bool HC_IsStairComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> exteriorStepComponents = HC_LoadExteriorStepComponents();
    if( exteriorStepComponents.find( id ) != exteriorStepComponents.end() )
        return true;

    static const std::unordered_map<UI16, HouseStairComponent> components = HC_LoadStairComponents();
    for( const auto &entry : components )
    {
        if( entry.second.stairId == id || entry.second.blockId == id )
            return true;
    }

    return HC_IsKnownExteriorStepTile( id );
}

static std::unordered_set<UI16> HC_LoadFloorComponents()
{
    std::unordered_set<UI16> components;
    HC_LoadComponentIdsFromFile( components, "floors.txt", 1, 16 );
    return components;
}

static bool HC_IsFloorComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> components = HC_LoadFloorComponents();
    return ( components.find( id ) != components.end() );
}

static std::unordered_set<UI16> HC_LoadRoofComponents()
{
    std::unordered_set<UI16> components;
    // Recognize all roof art, even when its era is unavailable for new placement.
    // Existing designs must still load, save, and allow roof removal.
    HC_LoadComponentIdsFromFile( components, "roof.txt", 3, 18, false );
    return components;
}

static bool HC_IsRoofComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> components = HC_LoadRoofComponents();
    return ( components.find( id ) != components.end() );
}

static std::unordered_set<UI16> HC_LoadDoorComponents()
{
    std::unordered_set<UI16> components;
    HC_LoadComponentIdsFromFile( components, "doors.txt", 1, 8 );
    return components;
}

static bool HC_IsDoorComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> components = HC_LoadDoorComponents();
    return ( components.find( id ) != components.end() );
}

static std::unordered_set<UI16> HC_LoadTeleporterComponents()
{
    std::unordered_set<UI16> components;
    HC_LoadComponentIdsFromFile( components, "teleprts.txt", 1, 16 );
    return components;
}

static bool HC_IsTeleporterComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> components = HC_LoadTeleporterComponents();
    return ( components.find( id ) != components.end() );
}

static bool HC_IsFixtureComponentTile( UI16 id )
{
    return HC_IsDoorComponentTile( id ) || HC_IsTeleporterComponentTile( id );
}

static void HC_LoadComponentIdsFromFile( std::unordered_set<UI16> &components, const std::string &componentFileName, size_t firstIndex, size_t lastIndex, bool enforceEra )
{
    std::ifstream input;
    std::string fileName;
    if( !HC_OpenComponentFile( componentFileName, input, fileName ))
    {
        Console.Warning( oldstrutil::format( "Unable to load custom housing components from %s", fileName.c_str() ));
        return;
    }

    std::string line;
    UI32 lineNo = 0;
    while( std::getline( input, line ))
    {
        ++lineNo;
        if( line.empty() || lineNo <= 2 )
            continue;

        const auto tokens = HC_SplitTabLine( line );
        if( tokens.size() <= lastIndex )
            continue;

        if( enforceEra && !HC_ComponentEraAllowed( tokens, componentFileName == "stairs.txt" ? 14 : lastIndex + 1 ))
            continue;

        for( size_t index = firstIndex; index <= lastIndex; ++index )
        {
            UI16 componentId = 0;
            if( HC_ParseComponentId( tokens, index, componentId ) && Map->IsValidTile( componentId ))
                components.insert( componentId );
        }
    }
}

static std::unordered_set<UI16> HC_LoadPlaceableComponents()
{
    std::unordered_set<UI16> components;

    HC_LoadComponentIdsFromFile( components, "walls.txt", 3, 16 );
    HC_LoadComponentIdsFromFile( components, "floors.txt", 1, 16 );
    HC_LoadComponentIdsFromFile( components, "roof.txt", 3, 18 );
    HC_LoadComponentIdsFromFile( components, "misc.txt", 3, 10 );
    HC_LoadComponentIdsFromFile( components, "teleprts.txt", 1, 16 );
    HC_LoadComponentIdsFromFile( components, "doors.txt", 1, 8 );
    HC_LoadComponentIdsFromFile( components, "stairs.txt", 1, 9 );

    return components;
}

static bool HC_IsPlaceableComponentTile( UI16 id )
{
    static const std::unordered_set<UI16> components = HC_LoadPlaceableComponents();
    return ( components.find( id ) != components.end() );
}

static std::unordered_map<UI16, HouseSupportInfo> HC_LoadSupportInfo()
{
    std::unordered_map<UI16, HouseSupportInfo> supportInfo;
    std::ifstream input;
    std::string fileName;
    if( !HC_OpenComponentFile( "suppinfo.txt", input, fileName ))
    {
        Console.Warning( oldstrutil::format( "Unable to load custom housing support info from %s", fileName.c_str() ));
        return supportInfo;
    }

    std::string line;
    UI32 lineNo = 0;
    while( std::getline( input, line ))
    {
        ++lineNo;
        if( line.empty() || lineNo <= 2 )
            continue;

        const auto tokens = HC_SplitTabLine( line );
        if( tokens.size() < 16 )
            continue;

        UI16 tileId = 0;
        bool top = false;
        bool bottom = false;
        bool directSupports = false;

        if( !HC_ParseComponentId( tokens, 1, tileId ))
            continue;
        if( !HC_ParseComponentFlag( tokens, 2, top ))
            continue;
        if( !HC_ParseComponentFlag( tokens, 3, bottom ))
            continue;
        if( !HC_ParseComponentFlag( tokens, 12, directSupports ))
            continue;

        HouseSupportInfo info;
        info.top = top;
        info.bottom = bottom;
        info.directSupports = directSupports;
        supportInfo[tileId] = info;
    }

    return supportInfo;
}

static bool HC_GetSupportInfo( UI16 id, HouseSupportInfo &info )
{
    static const std::unordered_map<UI16, HouseSupportInfo> supportInfo = HC_LoadSupportInfo();
    auto it = supportInfo.find( id );
    if( it == supportInfo.end() )
        return false;

    info = it->second;
    return true;
}

static bool HC_TileDirectlySupports( UI16 id )
{
    HouseSupportInfo info;
    if( !HC_GetSupportInfo( id, info ))
        return false;

    return info.directSupports || info.top;
}

static bool HC_HasTileAt( const std::vector<HouseTileEntry> &tiles, SI08 x, SI08 y, SI08 z, bool requireDirectSupport )
{
    for( const auto &tile : tiles )
    {
        if( tile.x != x || tile.y != y || tile.z != z )
            continue;

        if( !requireDirectSupport || HC_TileDirectlySupports( tile.id ))
            return true;
    }

    return false;
}

static bool HC_HasFloorOverlayAt( const std::vector<HouseTileEntry> &tiles, SI08 x, SI08 y, SI08 z )
{
    for( const auto &tile : tiles )
    {
        if( tile.x == x && tile.y == y && tile.z == z && HC_IsFloorComponentTile( tile.id ))
            return true;
    }

    return false;
}

static bool HC_HasExteriorStepReplacementAt( const HouseCustomSession &s, SI08 x, SI08 y )
{
    for( const auto &tile : s.tiles )
    {
        if( tile.x == x && tile.y == y && HC_IsExteriorStepTile( tile.id ) && HC_IsExteriorStepLocation( s, tile.x, tile.y, tile.z ))
            return true;
    }

    return false;
}

static bool HC_CanBuildAt( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z )
{
    if( y == s.maxY )
        return false;

    if( z != FloorToDesignZ( 0 ))
        return true;

    for( const auto &tile : s.baseTiles )
    {
        if( tile.x != x || tile.y != y || tile.z != z )
            continue;

        return ( tile.id == CUSTOM_FOUNDATION_DIRT_ID );
    }

    return true;
}

static bool HC_HasRequiredSupport( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    if( HC_IsRoofComponentTile( id ))
        return HC_ValidRoofPosition( s, x, y, z );

    if( HC_IsStairComponentTile( id ) || ( Map->IsValidTile( id ) && HC_IsExteriorStepLocation( s, x, y, z )))
        return true;

    HouseSupportInfo placedInfo;
    if( !HC_GetSupportInfo( id, placedInfo ) || !placedInfo.bottom )
        return true;

    if( z <= FloorToDesignZ( 0 ) || ( y == s.maxY && z == DESIGN_FOUNDATION_Z ))
        return true;

    // Upper-story floors and the walls placed on them share the same design
    // Z plane. Treat that floor overlay as direct support before looking one
    // story below for supporting structural components.
    if( HC_HasFloorOverlayAt( s.tiles, x, y, z ))
        return true;

    const SI16 belowZ = static_cast<SI16>( z - 20 );
    if( belowZ < -128 || belowZ > 127 )
        return false;

    const SI08 supportZ = static_cast<SI08>( belowZ );
    return HC_HasTileAt( s.tiles, x, y, supportZ, true ) || HC_HasTileAt( s.baseTiles, x, y, supportZ, true );
}

static bool HC_FindStairTileAt( const HouseCustomSession &s, SI08 x, SI08 y, SI08 z, UI16 &id, SI08 &tileZ )
{
    for( const auto &tile : s.tiles )
    {
        if( tile.x == x && tile.y == y && tile.z == z && HC_IsStairComponentTile( tile.id ))
        {
            id = tile.id;
            tileZ = tile.z;
            return true;
        }
    }

    const SI16 nextZ = static_cast<SI16>( z + 5 );
    if( nextZ < -128 || nextZ > 127 )
        return false;

    for( const auto &tile : s.tiles )
    {
        if( tile.x == x && tile.y == y && tile.z == static_cast<SI08>( nextZ ) && HC_IsStairComponentTile( tile.id ))
        {
            id = tile.id;
            tileZ = tile.z;
            return true;
        }
    }

    return false;
}

static bool HC_StairTileExists( const HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    for( const auto &tile : s.tiles )
    {
        if( tile.id == id && tile.x == x && tile.y == y && tile.z == z )
            return true;
    }

    return false;
}

static bool HC_DeleteStairs( HouseCustomSession &s, UI16 id, SI08 x, SI08 y, SI08 z )
{
    UI16 stairId = id;
    SI08 stairZ = z;

    if( !HC_IsStairComponentTile( stairId ) || !HC_StairTileExists( s, stairId, x, y, z ))
    {
        if( !HC_FindStairTileAt( s, x, y, z, stairId, stairZ ))
            return false;
    }

    if( stairZ < FloorToDesignZ( 0 ))
        return false;

    const SI16 zOffset = static_cast<SI16>( stairZ - FloorToDesignZ( 0 ));
    if(( zOffset % 5 ) != 0 )
        return false;

    const SI16 height = static_cast<SI16>(( zOffset % 20 ) / 5 );
    const SI16 zStart = static_cast<SI16>( stairZ - ( height * 5 ));
    if( zStart < -128 || zStart > 127 )
        return false;

    static const std::unordered_map<UI16, HouseStairComponent> components = HC_LoadStairComponents();
    for( const auto &entry : components )
    {
        const HouseStairComponent &component = entry.second;
        if( component.stairId != stairId )
            continue;

        const SI16 xStart = static_cast<SI16>( x - ( component.xStep * height ));
        const SI16 yStart = static_cast<SI16>( y - ( component.yStep * height ));
        bool matched = true;

        for( SI16 step = 0; step < 4; ++step )
        {
            const SI16 rx = static_cast<SI16>( xStart + ( component.xStep * step ));
            const SI16 ry = static_cast<SI16>( yStart + ( component.yStep * step ));
            const SI16 rz = static_cast<SI16>( zStart + ( step * 5 ));

            if( rx < -128 || rx > 127 || ry < -128 || ry > 127 || rz < -128 || rz > 127 ||
                !HC_StairTileExists( s, stairId, static_cast<SI08>( rx ), static_cast<SI08>( ry ), static_cast<SI08>( rz )))
            {
                matched = false;
                break;
            }
        }

        if( !matched )
            continue;

        bool removed = false;
        for( SI16 step = 0; step < 4; ++step )
        {
            const SI16 rx = static_cast<SI16>( xStart + ( component.xStep * step ));
            const SI16 ry = static_cast<SI16>( yStart + ( component.yStep * step ));
            const SI16 rz = static_cast<SI16>( zStart + ( step * 5 ));
            if( HC_RemoveTile( s, stairId, static_cast<SI08>( rx ), static_cast<SI08>( ry ), static_cast<SI08>( rz )))
                removed = true;
        }

        return removed;
    }

    return false;
}

static void HC_RemoveUnsupportedTiles( HouseCustomSession &s )
{
    bool removed = true;
    while( removed )
    {
        removed = false;
        for( auto it = s.tiles.begin(); it != s.tiles.end(); )
        {
            if( HC_HasRequiredSupport( s, it->id, it->x, it->y, it->z ))
            {
                ++it;
                continue;
            }

            it = s.tiles.erase( it );
            removed = true;
        }
    }
}

static bool HC_SanitizeDesignTiles( HouseCustomSession &s )
{
    std::vector<HouseTileEntry> pending = s.tiles;
    std::sort( pending.begin(), pending.end(), []( const HouseTileEntry &a, const HouseTileEntry &b )
    {
        if( a.z != b.z )
            return a.z < b.z;
        if( a.y != b.y )
            return a.y < b.y;
        if( a.x != b.x )
            return a.x < b.x;
        return a.id < b.id;
    });

    s.tiles.clear();
    bool changed = false;

    for( const auto &tile : pending )
    {
        // Roofs must survive commit at the exact Z at which the player placed
        // them, including offsets below the first or above the highest floor.
        if( HC_IsRoofComponentTile( tile.id ))
        {
            const size_t oldCount = s.tiles.size();
            if( !HC_InsertRoofTile( s, tile.id, tile.x, tile.y, tile.z ) || s.tiles.size() != oldCount + 1 )
                changed = true;
            continue;
        }

        if( HC_IsStairComponentTile( tile.id ) || HC_IsExteriorStepTile( tile.id ) ||
            ( Map->IsValidTile( tile.id ) && HC_IsExteriorStepLocation( s, tile.x, tile.y, tile.z )))
        {
            if( !HC_CanPlaceDesignTile( s, tile.id, tile.x, tile.y, tile.z ) &&
                !( Map->IsValidTile( tile.id ) && HC_IsExteriorStepLocation( s, tile.x, tile.y, tile.z )))
            {
                changed = true;
                continue;
            }

            s.tiles.push_back( tile );
            continue;
        }

        const size_t oldCount = s.tiles.size();
        if( !HC_AddTile( s, tile.id, tile.x, tile.y, tile.z ))
        {
            changed = true;
            continue;
        }

        if( s.tiles.size() != oldCount + 1 )
            changed = true;
    }

    const size_t beforeSupportCleanup = s.tiles.size();
    HC_RemoveUnsupportedTiles( s );
    if( s.tiles.size() != beforeSupportCleanup )
        changed = true;

    return changed || s.tiles.size() != pending.size();
}

static bool HC_AddExteriorStepMulti( HouseCustomSession &s, UI16 multiId, SI08 x, SI08 y, SI08 z )
{
    if( !Map->MultiExists( multiId ))
        return false;

    const auto& structure = Map->SeekMulti( multiId );
    std::vector<HouseTileEntry> pending;
    pending.reserve( structure.items.size() );
    bool touchesFrontStepRow = false;

    for( const auto &multiItem : structure.items )
    {
        if( multiItem.tileId == INVALIDID || multiItem.tileId == 1 )
            continue;

        SI16 rx = static_cast<SI16>( x + multiItem.offsetX );
        SI16 ry = static_cast<SI16>( y + multiItem.offsetY );
        SI16 rz = static_cast<SI16>( z + multiItem.altitude );

        if( rx < -128 || rx > 127 || ry < -128 || ry > 127 || rz < -128 || rz > 127 )
            return false;

        HouseTileEntry e;
        e.id = multiItem.tileId;
        e.x = static_cast<SI08>( rx );
        e.y = static_cast<SI08>( ry );
        e.z = static_cast<SI08>( rz );

        if( !Map->IsValidTile( e.id ) || !HC_IsExteriorStepLocation( s, e.x, e.y, e.z ) ||
            ( !HC_IsPlaceableComponentTile( e.id ) && !HC_IsKnownExteriorStepTile( e.id )))
            return false;

        if( e.y == s.maxY )
            touchesFrontStepRow = true;

        pending.push_back( e );
    }

    if( pending.empty() || !touchesFrontStepRow )
        return false;

    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( Map->IsValidTile( it->id ) && HC_IsExteriorStepLocation( s, it->x, it->y, it->z ))
            it = s.tiles.erase( it );
        else
            ++it;
    }

    for( const auto &tile : pending )
    {
        HC_RemoveAtXYZ( s, tile.x, tile.y, tile.z );
        s.tiles.push_back( tile );
    }

    return true;
}

static bool HC_AddComponentStairs( HouseCustomSession &s, UI16 multiId, SI08 x, SI08 y, SI08 z )
{
    HouseStairComponent component;
    if( !HC_FindStairComponent( multiId, component ))
        return false;

    if( !Map->IsValidTile( component.stairId ))
        return false;

    std::vector<HouseTileEntry> pending;
    pending.reserve( 4 );

    for( SI16 step = 0; step < 4; ++step )
    {
        const SI16 rx = static_cast<SI16>( x + ( component.xStep * step ));
        const SI16 ry = static_cast<SI16>( y + ( component.yStep * step ));
        const SI16 rz = static_cast<SI16>( z + ( step * 5 ));

        if( rx < -128 || rx > 127 || ry < -128 || ry > 127 || rz < -128 || rz > 127 )
            return false;

        HouseTileEntry e;
        e.id = component.stairId;
        e.x = static_cast<SI08>( rx );
        e.y = static_cast<SI08>( ry );
        e.z = static_cast<SI08>( rz );

        if( !HC_CanPlaceDesignTile( s, e.id, e.x, e.y, e.z ))
            return false;

        pending.push_back( e );
    }

    for( const auto &tile : pending )
    {
        HC_RemoveAtXYZ( s, tile.x, tile.y, tile.z );
        s.tiles.push_back( tile );
    }

    return !pending.empty();
}

bool HC_CommitSession( CSocket *sock )
{
    if( sock == nullptr || cwmWorldState->ServerData()->ExpansionCoreShardEra() < ER_AOS )
        return false;

    CChar *chr = sock->CurrcharObj();
    if( chr == nullptr )
        return false;

    HouseCustomSession *s = HC_GetSession( sock );
    if( s == nullptr )
        return false;

    CItem *houseItem = CalcItemObjFromSer( s->houseSerial );
    if( !ValidateObject( houseItem ))
        return false;

    CMultiObj *mMulti = FindMulti( houseItem );
    if( !ValidateObject( mMulti ))
        return false;

    if( mMulti->GetAosHouseRole( chr ) < 4)
    {
        return false;
    }

    HC_SanitizeDesignTiles( *s );
    if( !HC_CheckProtectedAddons( mMulti, *s ))
    {
        sock->SysMessage( "This design would obstruct an add-on that cannot be safely redeeded." );
        return false;
    }

    const SI32 oldPrice = HC_GetStoredHousePrice( houseItem, s->originalTiles );
    const SI32 commitCost = HC_GetCommitCost( houseItem, *s );
    const SI32 newPrice = std::max<SI32>( 0, oldPrice + commitCost - HC_GetCustomizationCost() );

    std::vector<std::pair<CItem *, CItem *>> replacements;
    if( !HC_PrepareAddonDeeds( chr, mMulti, *s, replacements ))
    {
        HC_FinishAddonDeeds( mMulti, replacements, false );
        sock->SysMessage( "Unable to pack the displaced add-ons. Your design has not been committed." );
        return false;
    }
    if( !HC_ProcessCommitCost( sock, chr, commitCost ))
    {
        HC_FinishAddonDeeds( mMulti, replacements, false );
        return false;
    }

    HC_FinishAddonDeeds( mMulti, replacements, true );
    HC_DeleteLegacyCustomHouseItems( mMulti );
    HC_SaveSerializedDesignTiles( mMulti, s->tiles );
    HC_SetStoredHousePrice( houseItem, newPrice );
    HC_RebuildCustomHouseFixtures( chr, houseItem, mMulti, s->tiles );
    s->revision = HC_BumpCommittedDesignRevision( mMulti );
    const bool hasCustomTiles = !s->tiles.empty();

    CPHouseCustomization endCustomization( s->houseSerial, false );
    sock->Send( &endCustomization );
    HC_EjectCustomHouseContents( chr, houseItem, mMulti, true );
    HC_EndSession( sock );

    if( !hasCustomTiles )
    {
        mMulti->RemoveFromSight( sock );
        houseItem->RemoveFromSight( sock );
    }

    HC_RefreshHouseToClient( sock, houseItem, mMulti );
    if( hasCustomTiles )
        HC_SendCommittedDesignState( sock, mMulti, false, false );

    return true;
}

void HC_LoadExistingCustomTiles( HouseCustomSession &s, CItem *houseItem, CMultiObj *mMulti )
{
    s.tiles.clear();

    if( !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    if( HC_LoadSerializedDesignTiles( mMulti, s.tiles ))
    {
        if( !HC_SerializedDesignStoresFoundationSteps( mMulti ))
            HC_AddFoundationStepTiles( s );

        HC_DeleteLegacyCustomHouseItems( mMulti );
        return;
    }

    HC_AddFoundationStepTiles( s );

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return;

    const SI16 baseX = houseItem->GetX();
    const SI16 baseY = houseItem->GetY();
    const SI08 baseZ = houseItem->GetZ();
    bool loadedLegacyTiles = false;

    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ))
            continue;

        if( !IsCustomHouseItem( it ))
            continue;

        HouseTileEntry e;
        e.id = it->GetId();

        // Convert world -> relative
        e.x = (SI08)( it->GetX() - baseX );
        e.y = (SI08)( it->GetY() - baseY );

        // Store design z as "relative to baseZ" (this matches your commit logic: baseZ + t.z)
        e.z = (SI08)( it->GetZ() - baseZ );

        s.tiles.push_back( e );
        loadedLegacyTiles = true;
    }

    if( loadedLegacyTiles )
        HC_SaveSerializedDesignTiles( mMulti, s.tiles );

    HC_DeleteLegacyCustomHouseItems( mMulti );
}

static void HC_RemoveCustomizerFootStairs( HouseCustomSession &s, CChar *chr, CItem *houseItem, CMultiObj *mMulti )
{
    if( !ValidateObject( chr ) || !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    const SI16 relX = static_cast<SI16>( chr->GetX() - houseItem->GetX() );
    const SI16 relY = static_cast<SI16>( chr->GetY() - houseItem->GetY() );
    if( relX < -128 || relX > 127 || relY < -128 || relY > 127 )
        return;

    const SI08 x = static_cast<SI08>( relX );
    const SI08 y = static_cast<SI08>( relY );
    bool removed = false;

    for( auto it = s.tiles.begin(); it != s.tiles.end(); )
    {
        if( it->x == x && it->y == y && HC_IsStairComponentTile( it->id ))
        {
            it = s.tiles.erase( it );
            removed = true;
        }
        else
        {
            ++it;
        }
    }

    if( !removed )
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList == nullptr )
        return;

    std::vector<CItem*> toDelete;
    for( const auto &obj : itemList->collection() )
    {
        CItem *it = static_cast<CItem*>( obj );
        if( !ValidateObject( it ) || !IsCustomHouseItem( it ))
            continue;

        if( it->GetX() == chr->GetX() && it->GetY() == chr->GetY() && HC_IsStairComponentTile( it->GetId() ))
            toDelete.push_back( it );
    }

    for( auto it : toDelete )
    {
        if( ValidateObject( it ))
            it->Delete();
    }
}

void HC_Backup( HouseCustomSession &s )
{
    s.backupTiles = s.tiles;
}

void HC_Restore( HouseCustomSession &s )
{
    s.tiles = s.backupTiles;
}

void HC_Revert( HouseCustomSession &s )
{
    s.tiles = s.originalTiles;
}

void HC_ClearAll( HouseCustomSession &s )
{
    s.tiles.clear();
}

void HC_BuildCombinedTiles( const HouseCustomSession &s, std::vector<HouseTileEntry> &out )
{
    out.clear();
    out.reserve( s.baseTiles.size() + s.tiles.size() );

    for( const auto &tile : s.baseTiles )
    {
        bool teleporterOverlay = false;
        for( const auto &designTile : s.tiles )
        {
            if( designTile.x == tile.x && designTile.y == tile.y && designTile.z == tile.z && HC_IsTeleporterComponentTile( designTile.id ))
            {
                teleporterOverlay = true;
                break;
            }
        }

        if( tile.id == CUSTOM_FOUNDATION_DIRT_ID && tile.z == FloorToDesignZ( 0 ) &&
            ( HC_HasFloorOverlayAt( s.tiles, tile.x, tile.y, tile.z ) || teleporterOverlay ))
            continue;

        if( tile.id == CUSTOM_FOUNDATION_STEP_ID && tile.z == DESIGN_FOUNDATION_Z && HC_HasExteriorStepReplacementAt( s, tile.x, tile.y ))
            continue;

        out.push_back( tile );
    }

    // Other Emus freezes fixtures back into the editable component list after the
    // ordinary design components. Teleporters share the base-floor plane and
    // cell, so emitting a floor after a teleporter hides the teleporter even
    // though it is still present in the design. Preserve that fixture-last
    // ordering whenever a detailed design state is built.
    for( const auto &tile : s.tiles )
    {
        bool teleporterOverlay = false;
        if( HC_IsFloorComponentTile( tile.id ))
        {
            for( const auto &designTile : s.tiles )
            {
                if( designTile.x == tile.x && designTile.y == tile.y && designTile.z == tile.z && HC_IsTeleporterComponentTile( designTile.id ))
                {
                    teleporterOverlay = true;
                    break;
                }
            }
        }

        if( teleporterOverlay )
            continue;

        if( !HC_IsFixtureComponentTile( tile.id ))
            out.push_back( tile );
    }

    for( const auto &tile : s.tiles )
    {
        if( HC_IsFixtureComponentTile( tile.id ))
            out.push_back( tile );
    }
}

void HC_SendDesignState( CSocket *sock, const HouseCustomSession &s, bool enableResponse )
{
    if( sock == nullptr )
        return;

    CPHouseDesignStateGeneral generalState( s.houseSerial, s.revision );
    sock->Send( &generalState );

    std::vector<HouseTileEntry> sendTiles;
    HC_BuildCombinedTiles( s, sendTiles );
    CPHouseDesignStateDetailed detailedState( s.houseSerial, s.revision, sendTiles, enableResponse );
    sock->Send( &detailedState );
}

static void GetFoundationGraphics( FoundationType type, UI16 &east, UI16 &south, UI16 &post, UI16 &corner )
{
    switch( type )
    {
        case FT_DarkWood:  corner=0x0014; east=0x0015; south=0x0016; post=0x0017; break;
        case FT_LightWood: corner=0x00BD; east=0x00BE; south=0x00BF; post=0x00C0; break;
        case FT_Dungeon:   corner=0x02FD; east=0x02FF; south=0x02FE; post=0x0300; break;
        case FT_Brick:     corner=0x0041; east=0x0043; south=0x0042; post=0x0044; break;
        case FT_Stone:     corner=0x0065; east=0x0064; south=0x0063; post=0x0066; break;
		default:           corner=0x0065; east=0x0064; south=0x0063; post=0x0066; break;
    }
}

static void HC_ApplyFoundationBaseTiles( FoundationType fType, SI16 width, SI16 height, SI16 xCenter, SI16 yCenter, SI08 designZ, std::vector<HouseTileEntry> &baseTiles )
{
    baseTiles.clear();

    UI16 east, south, post, corner;
    GetFoundationGraphics( fType, east, south, post, corner );

    auto Add = [&]( UI16 id, SI16 rx, SI16 ry )
    {
        HouseTileEntry e;
        e.id = id;
        e.x  = (SI08)rx;
        e.y  = (SI08)ry;
        e.z  = designZ;
        baseTiles.push_back( e );
    };

    const SI16 westCol  = 0 - xCenter;
    const SI16 eastCol  = (width  - 1) - xCenter;
    const SI16 southRow = 0 - yCenter;
    const SI16 northRow = (height - 1) - yCenter;

    // Other Emus starts with the original foundation multi, whose buildable
    // footprint contains dirt at Z+7, before replacing the visible border.
    // Since UOX3 synthesizes the foundation instead of copying that multi,
    // recreate those permanent base-floor tiles here. Player flooring is
    // layered at the same Z and HC_BuildCombinedTiles suppresses the dirt
    // wherever such an overlay exists.
    for( SI16 x = 1; x < width; ++x )
    {
        for( SI16 y = 1; y < height; ++y )
        {
            HouseTileEntry dirt;
            dirt.id = CUSTOM_FOUNDATION_DIRT_ID;
            dirt.x = static_cast<SI08>( x - xCenter );
            dirt.y = static_cast<SI08>( y - yCenter );
            dirt.z = FloorToDesignZ( 0 );
            baseTiles.push_back( dirt );
        }
    }

    // Corner / post anchors
    Add( post,   westCol,  southRow );
    Add( corner, eastCol,  northRow );

    // South and North edges
    for( SI16 x = 1; x < width; ++x )
    {
        Add( south, x - xCenter, southRow );

        if( x < width - 1 )
            Add( south, x - xCenter, northRow );
    }

    // West and East edges
    for( SI16 y = 1; y < height; ++y )
    {
        Add( east, westCol, y - yCenter );

        if( y < height - 1 )
            Add( east, eastCol, y - yCenter );
    }

}

static void HC_RefreshHouseToClient( CSocket *sock, CItem *houseItem, CMultiObj *mMulti )
{
    if( sock == nullptr || !ValidateObject( houseItem ) || !ValidateObject( mMulti ))
        return;

    auto itemList = mMulti->GetItemsInMultiList();
    if( itemList != nullptr )
    {
        for( const auto &obj : itemList->collection() )
        {
            CItem *it = static_cast<CItem*>( obj );
            if( !ValidateObject( it ))
                continue;

            if( IsCustomHouseItem( it ))
                continue;

            // Ensure the client receives the item state again.
            // Many UOX3 objects have Update( sock ) or SendToSocket methods.
            // Use whichever exists in your codebase.
            it->Update( sock );
        }
    }

    houseItem->Update( sock );
}

void HC_RemoveAtXYZ( HouseCustomSession& s, SI08 x, SI08 y, SI08 z )
{
	for( auto it = s.tiles.begin(); it != s.tiles.end(); )
	{
		if( it->x == x && it->y == y && it->z == z )
        {
			it = s.tiles.erase( it );
        }
		else
			++it;
	}
}

namespace zlibhelper
{
    std::vector<UI08> Decompress( const std::vector<UI08> &source, size_t decompressedSize )
    {
        uLongf srcSize = static_cast<uLongf>( source.size() );
        uLongf dstSize = static_cast<uLongf>( decompressedSize );

        std::vector<UI08> dest( decompressedSize, 0 );
        int status = uncompress2( dest.data(), &dstSize, source.data(), &srcSize );
        if( status != Z_OK )
        {
            dest.clear();
            return dest;
        }

        dest.resize( dstSize );
        return dest;
    }

    std::vector<UI08> Compress( const std::vector<UI08> &source )
    {
        uLongf outSize = compressBound( static_cast<uLong>( source.size() ) );
        std::vector<UI08> out( outSize, 0 );

        int status = compress2(
            reinterpret_cast<Bytef*>( out.data() ), &outSize,
            reinterpret_cast<const Bytef*>( source.data() ), static_cast<uLongf>( source.size() ),
            Z_DEFAULT_COMPRESSION
        );

        if( status != Z_OK )
        {
            out.clear();
            return out;
        }

        out.resize( outSize );
        return out;
    }
}
