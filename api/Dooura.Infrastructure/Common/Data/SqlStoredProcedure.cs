using System.Collections.Concurrent;
using System.Data;
using System.Data.SqlClient;
using System.Dynamic;
using System.Globalization;
using System.Reflection;

namespace Dooura.Infrastructure.Common.Data
{
    /// <summary>
    /// Native ADO.NET helpers for stored procedures (replaces Dapper usage patterns).
    /// </summary>
    internal static class SqlStoredProcedure
    {
        private static readonly ConcurrentDictionary<Type, PropertyInfo[]> WritablePropertiesCache = new();

        public static SqlCommand CreateCommand(SqlConnection connection, string procedureName, IEnumerable<SqlParameter> parameters)
        {
            var cmd = new SqlCommand(procedureName, connection)
            {
                CommandType = CommandType.StoredProcedure
            };
            foreach (var p in parameters)
                cmd.Parameters.Add(p);
            return cmd;
        }

        public static SqlParameter InParam(string name, object? value) =>
            new(name, value ?? DBNull.Value);

        public static SqlParameter OutputNVarChar(string parameterName) =>
            new(parameterName, SqlDbType.NVarChar, -1)
            {
                Direction = ParameterDirection.Output
            };

        public static Dictionary<string, object?> ReadCurrentRowAsDictionary(SqlDataReader reader)
        {
            var dict = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < reader.FieldCount; i++)
            {
                var col = reader.GetName(i);
                dict[col] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            }
            return dict;
        }

        public static async Task<Dictionary<string, object?>?> ReadFirstRowAsDictionaryAsync(SqlDataReader reader, CancellationToken cancellationToken = default)
        {
            if (!await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
                return null;
            return ReadCurrentRowAsDictionary(reader);
        }

        public static async Task<List<Dictionary<string, object?>>> ReadAllRowsAsDictionaryAsync(SqlDataReader reader, CancellationToken cancellationToken = default)
        {
            var list = new List<Dictionary<string, object?>>();
            while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
                list.Add(ReadCurrentRowAsDictionary(reader));
            return list;
        }

        public static ExpandoObject ToExpando(Dictionary<string, object?> row)
        {
            IDictionary<string, object?> expando = new ExpandoObject();
            foreach (var kv in row)
                expando[kv.Key] = kv.Value;
            return (ExpandoObject)expando;
        }

        public static async Task<ExpandoObject?> ExecuteQuerySingleDynamicAsync(
            SqlConnection connection,
            string procedureName,
            SqlParameter[] parameters,
            CancellationToken cancellationToken = default)
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var cmd = CreateCommand(connection, procedureName, parameters);
            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            var row = await ReadFirstRowAsDictionaryAsync(reader, cancellationToken).ConfigureAwait(false);
            return row == null ? null : ToExpando(row);
        }

        public static async Task<List<dynamic>> ExecuteQueryListDynamicAsync(
            SqlConnection connection,
            string procedureName,
            SqlParameter[] parameters,
            CancellationToken cancellationToken = default)
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var cmd = CreateCommand(connection, procedureName, parameters);
            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            var rows = await ReadAllRowsAsDictionaryAsync(reader, cancellationToken).ConfigureAwait(false);
            var list = new List<dynamic>(rows.Count);
            foreach (var r in rows)
                list.Add(ToExpando(r));
            return list;
        }

        public static async Task<T?> ExecuteQuerySingleAsync<T>(
            SqlConnection connection,
            string procedureName,
            SqlParameter[] parameters,
            CancellationToken cancellationToken = default) where T : class, new()
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var cmd = CreateCommand(connection, procedureName, parameters);
            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            if (!await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
                return null;
            return MapCurrentRowTo<T>(reader);
        }

        public static async Task<List<T>> ExecuteQueryListAsync<T>(
            SqlConnection connection,
            string procedureName,
            SqlParameter[] parameters,
            CancellationToken cancellationToken = default) where T : class, new()
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var cmd = CreateCommand(connection, procedureName, parameters);
            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            var list = new List<T>();
            while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
                list.Add(MapCurrentRowTo<T>(reader));
            return list;
        }

        public static async Task ExecuteNonQueryAsync(
            SqlConnection connection,
            string procedureName,
            SqlParameter[] parameters,
            CancellationToken cancellationToken = default)
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var cmd = CreateCommand(connection, procedureName, parameters);
            await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
        }

        public static string? GetOutputString(SqlParameter parameter)
        {
            var v = parameter.Value;
            if (v == null || v == DBNull.Value)
                return null;
            return Convert.ToString(v, CultureInfo.InvariantCulture);
        }

        public static int GetInt32(Dictionary<string, object?> row, params string[] columnNames)
        {
            foreach (var col in columnNames)
            {
                foreach (var kv in row)
                {
                    if (string.Equals(kv.Key, col, StringComparison.OrdinalIgnoreCase) && kv.Value != null)
                        return Convert.ToInt32(kv.Value, CultureInfo.InvariantCulture);
                }
            }
            return 0;
        }

        public static T MapCurrentRowTo<T>(SqlDataReader reader) where T : class, new()
        {
            var obj = new T();
            var props = WritablePropertiesCache.GetOrAdd(typeof(T), GetWritableInstanceProperties);
            for (var i = 0; i < reader.FieldCount; i++)
            {
                if (reader.IsDBNull(i))
                    continue;
                var colName = reader.GetName(i);
                var prop = FindProperty(props, colName);
                if (prop == null || !prop.CanWrite)
                    continue;
                var raw = reader.GetValue(i);
                try
                {
                    var converted = ConvertSqlValue(raw, prop.PropertyType);
                    prop.SetValue(obj, converted);
                }
                catch
                {
                    // Skip incompatible column
                }
            }
            return obj;
        }

        private static PropertyInfo? FindProperty(PropertyInfo[] props, string columnName)
        {
            foreach (var p in props)
            {
                if (string.Equals(p.Name, columnName, StringComparison.OrdinalIgnoreCase))
                    return p;
            }
            return null;
        }

        private static PropertyInfo[] GetWritableInstanceProperties(Type type) =>
            type.GetProperties(BindingFlags.Instance | BindingFlags.Public)
                .Where(p => p.CanWrite && p.GetIndexParameters().Length == 0)
                .ToArray();

        private static object? ConvertSqlValue(object raw, Type propertyType)
        {
            var targetNonNull = Nullable.GetUnderlyingType(propertyType) ?? propertyType;

            if (raw == null || raw is DBNull)
                return IsNullableType(propertyType) ? null : GetDefaultValue(propertyType);

            if (targetNonNull.IsInstanceOfType(raw))
                return raw;

            if (targetNonNull == typeof(string))
                return raw.ToString();

            if (targetNonNull == typeof(byte[]) && raw is byte[] bytes)
                return bytes;

            if (targetNonNull == typeof(Guid))
            {
                if (raw is Guid g)
                    return g;
                return Guid.Parse(Convert.ToString(raw, CultureInfo.InvariantCulture)!);
            }

            if (targetNonNull == typeof(DateTimeOffset))
            {
                if (raw is DateTimeOffset dto)
                    return dto;
                if (raw is DateTime dt)
                    return new DateTimeOffset(dt);
            }

            if (targetNonNull.IsEnum)
                return Enum.ToObject(targetNonNull, raw);

            try
            {
                return Convert.ChangeType(raw, targetNonNull, CultureInfo.InvariantCulture);
            }
            catch
            {
                if (raw is decimal dec && targetNonNull == typeof(double))
                    return (double)dec;
                if (raw is double dbl && targetNonNull == typeof(decimal))
                    return Convert.ToDecimal(dbl, CultureInfo.InvariantCulture);
                throw;
            }
        }

        private static bool IsNullableType(Type t) =>
            !t.IsValueType || Nullable.GetUnderlyingType(t) != null;

        private static object? GetDefaultValue(Type t)
        {
            if (t.IsValueType && Nullable.GetUnderlyingType(t) == null)
                return Activator.CreateInstance(t);
            return null;
        }
    }
}
