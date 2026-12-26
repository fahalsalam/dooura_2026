namespace Dooura.Core.ValueObjects
{
    public class Email
    {
        public string Value { get; }
        public Email(string value)
        {
            // Add validation logic if needed
            Value = value;
        }
        public override string ToString() => Value;
    }
}