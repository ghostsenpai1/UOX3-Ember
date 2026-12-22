#ifndef UOX3_ENTITY_HANDLE_H
#define UOX3_ENTITY_HANDLE_H

#include "enums.h"
class CSocket;
#include "typedefs.h"

#include <unordered_map>

struct EntityHandle
{
	SERIAL serial = INVALIDSERIAL;
	UI32 generation = 0;
	ObjectType type = OT_CBO;

	explicit operator bool() const noexcept
	{
		return serial != INVALIDSERIAL && generation != 0 && type != OT_CBO;
	}

	bool operator == ( const EntityHandle& other ) const noexcept
	{
		return serial == other.serial && generation == other.generation && type == other.type;
	}

	bool operator != ( const EntityHandle& other ) const noexcept
	{
		return !( *this == other );
	}

	bool operator < ( const EntityHandle& other ) const noexcept
	{
		if( serial != other.serial )
		{
			return serial < other.serial;
		}
		if( generation != other.generation )
		{
			return generation < other.generation;
		}
		return type < other.type;
	}
};

// Tracks object lifetimes independently from their memory addresses. Reusing a
// serial produces a new generation, so an older handle cannot resolve to the
// replacement entity.
template <typename T>
class EntityRegistry
{
public:
	void Track( T *object )
	{
		if( object != nullptr )
		{
			objectHandles.try_emplace( object );
		}
	}

	EntityHandle Register( T *object, SERIAL serial, ObjectType type )
	{
		if( object == nullptr || serial == INVALIDSERIAL || type == OT_CBO )
		{
			return {};
		}

		Track( object );
		Unregister( object );
		UI32& generation = serialGenerations[serial];
		++generation;
		if( generation == 0 )
		{
			++generation;
		}

		const EntityHandle handle{ serial, generation, type };
		const auto previous = serialEntries.find( serial );
		if( previous != serialEntries.end() && previous->second.object != object )
		{
			objectHandles[previous->second.object] = {};
		}

		serialEntries[serial] = { object, handle };
		objectHandles[object] = handle;
		return handle;
	}

	void Unregister( T *object )
	{
		const auto found = objectHandles.find( object );
		if( found == objectHandles.end() )
		{
			return;
		}

		const EntityHandle handle = found->second;
		if( handle )
		{
			const auto entry = serialEntries.find( handle.serial );
			if( entry != serialEntries.end() && entry->second.object == object && entry->second.handle == handle )
			{
				serialEntries.erase( entry );
			}
		}
		found->second = {};
	}

	void Forget( T *object )
	{
		Unregister( object );
		objectHandles.erase( object );
	}

	bool IsTracked( const T *object ) const noexcept
	{
		return object != nullptr && objectHandles.find( object ) != objectHandles.end();
	}

	EntityHandle HandleFor( const T *object ) const noexcept
	{
		const auto found = objectHandles.find( object );
		return found == objectHandles.end() ? EntityHandle{} : found->second;
	}

	T *Resolve( const EntityHandle& handle ) const noexcept
	{
		if( !handle )
		{
			return nullptr;
		}

		const auto found = serialEntries.find( handle.serial );
		if( found == serialEntries.end() || found->second.handle != handle )
		{
			return nullptr;
		}
		return found->second.object;
	}

private:
	struct Entry
	{
		T *object = nullptr;
		EntityHandle handle;
	};

	std::unordered_map<const T *, EntityHandle> objectHandles;
	std::unordered_map<SERIAL, Entry> serialEntries;
	std::unordered_map<SERIAL, UI32> serialGenerations;
};

#endif // UOX3_ENTITY_HANDLE_H
