#ifndef UOX3_DIRECTSCRIPTREGISTRY_H
#define UOX3_DIRECTSCRIPTREGISTRY_H

#include <array>
#include <cstddef>
#include <cstdint>

template<typename ScriptType>
class DirectScriptRegistry
{
public:
	using ScriptId = std::uint16_t;
	static constexpr std::size_t SlotCount = 1u << 16;

	ScriptType *Get( ScriptId scriptId ) const noexcept
	{
		return scripts[scriptId];
	}

	bool Register( ScriptId scriptId, ScriptType *script ) noexcept
	{
		if( script == nullptr || scripts[scriptId] != nullptr )
		{
			return false;
		}

		scripts[scriptId] = script;
		++generation;
		return true;
	}

	void Assign( ScriptId scriptId, ScriptType *script ) noexcept
	{
		if( scripts[scriptId] != script )
		{
			scripts[scriptId] = script;
			++generation;
		}
	}

	void BeginRebuild( void ) noexcept
	{
		scripts.fill( nullptr );
	}

	void FinishRebuild( void ) noexcept
	{
		++generation;
	}

	void Remove( ScriptId scriptId ) noexcept
	{
		scripts[scriptId] = nullptr;
		++generation;
	}

	void Clear( void ) noexcept
	{
		scripts.fill( nullptr );
		++generation;
	}

	std::uint64_t Generation( void ) const noexcept
	{
		return generation;
	}

private:
	std::array<ScriptType *, SlotCount> scripts{};
	std::uint64_t generation = 0;
};

#endif // UOX3_DIRECTSCRIPTREGISTRY_H
